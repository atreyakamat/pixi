import { LAYER_DEFS, buildFragment, buildFusedFragment, isPointwise } from "./layerDefs";
import { drawOverlays } from "./overlays";
import type { GpuLayerKind, LayerSpec, OverlaySpec, Preset } from "./types";

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main(){ v_uv = a_pos*0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }`;

// Crops the source to the output aspect (cover) and optionally mirrors it.
const CROP_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv; out vec4 outColor;
uniform sampler2D u_tex; uniform vec2 u_crop; uniform float u_mirror;
void main(){
  vec2 uv = (v_uv - 0.5)*u_crop + 0.5;
  if (u_mirror > 0.5) uv.x = 1.0 - uv.x;
  outColor = vec4(texture(u_tex, uv).rgb, 1.0);
}`;

// Blends two finished looks (the mixer).
const MIX_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv; out vec4 outColor;
uniform sampler2D u_a; uniform sampler2D u_b; uniform float u_t;
void main(){ outColor = vec4(mix(texture(u_a, v_uv).rgb, texture(u_b, v_uv).rgb, u_t), 1.0); }`;

// Mixes processed with base by intensity, then composites the CPU overlay on top.
const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 v_uv; out vec4 outColor;
uniform sampler2D u_tex; uniform sampler2D u_base; uniform sampler2D u_overlay;
uniform float u_intensity; uniform float u_hasOverlay;
void main(){
  vec3 c = mix(texture(u_base, v_uv).rgb, texture(u_tex, v_uv).rgb, u_intensity);
  if (u_hasOverlay > 0.5) { vec4 o = texture(u_overlay, v_uv); c = mix(c, o.rgb, o.a); }
  outColor = vec4(c, 1.0);
}`;

export type LcdMode = "off" | "play" | "shoot";

export interface RenderOptions {
  preset: Preset | null;
  /** 0..1, blend between original and look. */
  intensity: number;
  mirror: boolean;
  lcd: LcdMode;
  /** Long side of the output in pixels. */
  maxSide: number;
  date?: Date;
  /** Overrides the preset aspect (width / height). */
  aspect?: number;
  /** Digital zoom, 1 = none. */
  zoom?: number;
  /** Layers for the lens in front of the look, if one is fitted. */
  lens?: LayerSpec[];
  /** Blend a second look in: its layers run on the same source and the two results are mixed by t (0..1). */
  mix?: { layers: LayerSpec[]; t: number };
}

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
}

interface Prog {
  program: WebGLProgram;
  loc: Map<string, WebGLUniformLocation | null>;
  /** False while the driver may still be compiling it. Asking it anything before then blocks the whole app. */
  ready: boolean;
  frag: WebGLShader;
}

/** KHR_parallel_shader_compile: lets a program be asked "are you finished?" without waiting for it. */
const COMPLETION_STATUS_KHR = 0x91b1;

/** Runs of colour-only layers (up to 5) share one pass; everything else is a pass of its own. */
const pointwise = new Map<GpuLayerKind, boolean>();
const isPoint = (k: GpuLayerKind) => {
  let v = pointwise.get(k);
  if (v === undefined) { v = isPointwise(k); pointwise.set(k, v); }
  return v;
};
function groupLayers(stack: LayerSpec[], fuse: boolean): LayerSpec[][] {
  const groups: LayerSpec[][] = [];
  for (const layer of stack) {
    if (layer.enabled === false) continue;
    const last = groups[groups.length - 1];
    if (fuse && last && last.length < 5 && isPoint(layer.kind) && isPoint(last[0].kind)) last.push(layer);
    else groups.push([layer]);
  }
  return groups;
}
const LCD_KINDS: LayerSpec[] = [{ kind: "scanlines" }, { kind: "chromatic" }];

const REF_SIDE = 1440; // grain/blur sizes are authored against a 1440px long side.

export class RetroRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private progs = new Map<string, Prog>();
  private targets: Target[] = [];
  private srcTex!: WebGLTexture;
  private overlayTex!: WebGLTexture;
  private overlayCanvas = document.createElement("canvas");
  private overlayKey = "";
  private hasSource = false;
  private srcW = 1;
  private srcH = 1;
  private w = 0;
  private h = 0;
  private vao!: WebGLVertexArrayObject;
  /** True when intermediate targets are half-float, so shadows don't band and highlights keep headroom. */
  private floatTargets = false;
  private builtLite = false;
  /** Use 8-bit render buffers (half the memory). Set by the device tier; rebuilt on the next frame. */
  lite = false;
  /** Merge neighbouring colour-only layers into one shader pass. */
  fuse = true;
  private parallel = false;
  /** Largest side a saved photo is rendered at. */
  captureCap = 4096;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      preserveDrawingBuffer: true,
      antialias: false,
      alpha: false,
    });
    if (!gl) throw new Error("WebGL2 is not available on this device.");
    this.gl = gl;
    this.initResources();
    // Android WebViews drop the GL context when the app is backgrounded. Recover instead of freezing.
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.initResources(); this.lost = false; this.onRestored?.(); });
  }

  /** True while the GL context is gone; callers should skip rendering. */
  lost = false;
  onRestored?: () => void;

  private initResources() {
    const gl = this.gl;
    this.parallel = !!gl.getExtension("KHR_parallel_shader_compile");
    this.progs.clear();
    this.fence = null;
    this.live = null;
    this.targets = [];
    this.overlayKey = "";
    this.hasSource = false;
    this.w = 0; this.h = 0;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vao = vao;

    this.srcTex = this.makeTexture();
    this.overlayTex = this.makeTexture();
  }

  private makeTexture(): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  /** Starts building a program and returns at once. The driver works on it in the background. */
  private begin(key: string, frag: () => string): Prog {
    const hit = this.progs.get(key);
    if (hit) return hit;
    const gl = this.gl;
    const shader = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const program = gl.createProgram()!;
    const fs = shader(gl.FRAGMENT_SHADER, frag());
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "a_pos");
    gl.linkProgram(program);
    const p: Prog = { program, loc: new Map<string, WebGLUniformLocation | null>(), ready: false, frag: fs };
    this.progs.set(key, p);
    return p;
  }

  /** The program, finished. Waits for the driver if it has to, so call it only for something about to be drawn. */
  private program(key: string, frag: () => string): Prog {
    const p = this.begin(key, frag);
    if (!p.ready) {
      const gl = this.gl;
      if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
        this.progs.delete(key);
        throw new Error(`Program "${key}" failed: ${gl.getShaderInfoLog(p.frag) || gl.getProgramInfoLog(p.program)}`);
      }
      p.ready = true;
    }
    return p;
  }

  private done(p: Prog): boolean {
    return p.ready || !this.parallel || !!this.gl.getProgramParameter(p.program, COMPLETION_STATUS_KHR);
  }

  private groupKey(g: LayerSpec[]): [string, () => string] {
    return g.length > 1
      ? [`fused:${g.map((l) => l.kind).join(",")}`, () => buildFusedFragment(g.map((l) => l.kind))]
      : [`layer:${g[0].kind}`, () => buildFragment(g[0].kind)];
  }

  /**
   * Starts compiling everything a look needs and says whether it can be drawn now without a pause.
   * Compiling on first use is what used to freeze the viewfinder when a new look was picked.
   */
  prepare(opts: Pick<RenderOptions, "preset" | "lens" | "mix" | "lcd">): boolean {
    if (this.lost || this.gl.isContextLost()) return false;
    const stacks = [[...(opts.lens ?? []), ...(opts.preset?.layers ?? []), ...(opts.lcd !== "off" ? LCD_KINDS : [])]];
    const need: Prog[] = [this.begin("crop", () => CROP_FRAG), this.begin("composite", () => COMPOSITE_FRAG)];
    if (opts.mix && opts.mix.t > 0.001) { stacks.push([...(opts.lens ?? []), ...opts.mix.layers]); need.push(this.begin("mix", () => MIX_FRAG)); }
    for (const st of stacks) for (const g of groupLayers(st, this.fuse)) need.push(this.begin(...this.groupKey(g)));
    return need.every((p) => this.done(p));
  }

  private soon: Pick<RenderOptions, "preset" | "lens" | "mix" | "lcd">[] = [];
  private soonOn = false;
  /** Builds the looks most likely to be picked next, one at a time while nothing else is going on. Replaces any earlier list. */
  prepareSoon(looks: Pick<RenderOptions, "preset" | "lens" | "mix" | "lcd">[]) {
    this.soon = [...looks];
    // Without background compiling this would only move the freeze somewhere else.
    if (this.soonOn || !this.parallel) return;
    this.soonOn = true;
    const idle = (run: () => void) => (typeof requestIdleCallback === "function" ? requestIdleCallback(run, { timeout: 1000 }) : setTimeout(run, 60));
    const next = () => {
      const look = this.soon[0];
      if (!look || this.lost) { this.soonOn = false; return; }
      let done = true;
      try { done = this.prepare(look); } catch { /* it will report itself when it is drawn */ }
      if (done) this.soon.shift();
      idle(next);
    };
    idle(next);
  }

  /** Resolves once `prepare` says yes, checking between frames. Gives up waiting after `ms` and lets the draw block instead. */
  async prepared(opts: Pick<RenderOptions, "preset" | "lens" | "mix" | "lcd">, ms = 4000): Promise<void> {
    const t0 = performance.now();
    while (!this.prepare(opts) && !this.lost && performance.now() - t0 < ms) await new Promise((r) => setTimeout(r, 8));
  }

  /** Compile every layer shader now and wait for each, so errors surface immediately. For tests and tools. */
  warmUp() {
    this.program("crop", () => CROP_FRAG);
    this.program("composite", () => COMPOSITE_FRAG);
    for (const k of Object.keys(LAYER_DEFS) as GpuLayerKind[]) this.program(`layer:${k}`, () => buildFragment(k));
  }

  private u(p: Prog, name: string) {
    let l = p.loc.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(p.program, name);
      p.loc.set(name, l);
    }
    return l;
  }

  private ensureTargets(w: number, h: number, need = 3) {
    if (this.w === w && this.h === h && this.targets.length >= need && this.builtLite === this.lite) return;
    this.builtLite = this.lite;
    const gl = this.gl;
    for (const t of this.targets) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    this.targets = [];
    // Half-float targets when the device can render to them; 8-bit otherwise. Probed once per context.
    const wantFloat = !this.lite && !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    const make = (float: boolean): boolean => {
      for (const t of this.targets) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
      this.targets = [];
      for (let i = 0; i < need; i++) {
        const tex = this.makeTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        const fbo = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        this.targets.push({ tex, fbo });
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
      }
      return true;
    };
    this.floatTargets = wantFloat && make(true);
    if (!this.floatTargets) make(false);
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.overlayCanvas.width = w;
    this.overlayCanvas.height = h;
    this.overlayKey = "";
  }

  /** Upload a new frame (video frame, image, or bitmap). Call every frame for live video. */
  setSource(src: TexImageSource, sw: number, sh: number) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    this.srcW = sw;
    this.srcH = sh;
    this.hasSource = true;
  }

  get ready() {
    return this.hasSource;
  }

  private draw() {
    this.gl.bindVertexArray(this.vao);
    this.gl.enableVertexAttribArray(0);
    this.gl.vertexAttribPointer(0, 2, this.gl.FLOAT, false, 0, 0);
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
  }

  private bindTex(unit: number, tex: WebGLTexture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  private textFor: { src: unknown; n: number; text: string } = { src: null, n: 0, text: "" };
  /** The overlays as text, for comparing. Worked out once per look rather than on every frame. */
  private overlayText(src: unknown, list: OverlaySpec[]): string {
    if (this.textFor.src !== src || this.textFor.n !== list.length) this.textFor = { src, n: list.length, text: JSON.stringify(list) };
    return this.textFor.text;
  }

  private packParams(layer: LayerSpec): Float32Array {
    const out = new Float32Array(16);
    LAYER_DEFS[layer.kind].params.forEach((d, i) => {
      out[i] = layer.params?.[d.key] ?? d.def;
    });
    return out;
  }

  static outputSize(aspect: number, maxSide: number) {
    let w: number;
    let h: number;
    if (aspect < 1) {
      h = maxSide;
      w = Math.round(maxSide * aspect);
    } else {
      w = maxSide;
      h = Math.round(maxSide / aspect);
    }
    return { w: w & ~1, h: h & ~1 };
  }

  /** The last frame asked for, so a capture can put the viewfinder back the way it was. */
  private lastFrame: { opts: RenderOptions; time: number } | null = null;

  /** The last look that was ready to draw, kept on screen while the next one compiles. */
  private live: RenderOptions | null = null;
  private waitingSince = 0;

  /**
   * For the viewfinder: draws the look if its shaders are built, and otherwise keeps showing the previous
   * look over the moving picture until they are. Returns false when nothing could be drawn yet.
   */
  renderLive(opts: RenderOptions, time: number): boolean {
    if (this.prepare(opts) || (this.waitingSince && performance.now() - this.waitingSince > 4000)) {
      this.live = opts; this.waitingSince = 0;
      this.render(opts, time);
      return true;
    }
    if (!this.waitingSince) this.waitingSince = performance.now();
    if (!this.live) return false;
    const { preset, lens, mix, lcd } = this.live;
    this.render({ ...opts, preset, lens, mix, lcd }, time);
    return true;
  }

  private fence: { sync: WebGLSync; at: number } | null = null;

  /** Drops a marker behind the work just sent, so `gpuBusy` can tell when the graphics chip has finished it. */
  mark() {
    const gl = this.gl;
    if (this.fence) gl.deleteSync(this.fence.sync);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    this.fence = sync ? { sync, at: performance.now() } : null;
  }

  /** Is the graphics chip still working on the last marked frame? Never waits. */
  gpuBusy(): boolean {
    if (!this.fence || this.lost) return false;
    if (this.gl.getSyncParameter(this.fence.sync, this.gl.SYNC_STATUS) !== this.gl.SIGNALED) return true;
    this.gl.deleteSync(this.fence.sync);
    this.fence = null;
    return false;
  }

  render(opts: RenderOptions, time: number) {
    if (this.lost || this.gl.isContextLost()) return;
    if (!this.hasSource) return;
    this.lastFrame = { opts, time };
    const gl = this.gl;
    const aspect = opts.aspect ?? opts.preset?.aspect ?? 3 / 4;
    const { w, h } = RetroRenderer.outputSize(aspect, opts.maxSide);
    this.ensureTargets(w, h, opts.mix && opts.mix.t > 0.001 ? 5 : 3);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);

    // 1) crop to target aspect
    const srcAspect = this.srcW / this.srcH;
    const z = Math.max(1, opts.zoom ?? 1);
    const base: [number, number] = srcAspect > aspect ? [aspect / srcAspect, 1] : [1, srcAspect / aspect];
    const crop: [number, number] = [base[0] / z, base[1] / z];
    const cp = this.program("crop", () => CROP_FRAG);
    gl.useProgram(cp.program);
    this.bindTex(0, this.srcTex);
    gl.uniform1i(this.u(cp, "u_tex"), 0);
    gl.uniform2f(this.u(cp, "u_crop"), crop[0], crop[1]);
    gl.uniform1f(this.u(cp, "u_mirror"), opts.mirror ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[0].fbo);
    this.draw();

    // 2) layer stack, ping-ponging between targets 1 and 2.
    // A lens goes in front of the look, so the look's grade, grain and vignette all land on the
    // bent picture rather than being bent themselves.
    const layers: LayerSpec[] = [...(opts.lens ?? []), ...(opts.preset?.layers ?? [])];
    const overlays: OverlaySpec[] = [...(opts.preset?.overlays ?? [])];
    if (opts.lcd !== "off") {
      layers.push({ kind: "scanlines", params: { lines: Math.round(h / 2.2), intensity: 0.14, angle: 35 } });
      layers.push({ kind: "chromatic", params: { amount: 0.12 } });
      overlays.push({ kind: "hud", variant: opts.lcd, color: "#ffffff" });
    }
    const scale = Math.max(w, h) / REF_SIDE;
    // Runs a layer stack from the cropped source, ping-ponging between two targets.
    const run = (stack: LayerSpec[], ping: [number, number]): Target => {
      let cur = this.targets[0];
      let next = ping[0];
      for (const g of groupLayers(stack, this.fuse)) {
        const prog = this.program(...this.groupKey(g));
        gl.useProgram(prog.program);
        this.bindTex(0, cur.tex);
        gl.uniform1i(this.u(prog, "u_tex"), 0);
        gl.uniform2f(this.u(prog, "u_res"), w, h);
        gl.uniform1f(this.u(prog, "u_time"), time);
        gl.uniform1f(this.u(prog, "u_scale"), scale);
        if (g.length === 1) gl.uniform4fv(this.u(prog, "u_p"), this.packParams(g[0]));
        else {
          const buf = new Float32Array(16 * g.length);
          g.forEach((l, n) => buf.set(this.packParams(l), n * 16));
          gl.uniform4fv(this.u(prog, "u_p"), buf);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.targets[next].fbo);
        this.draw();
        cur = this.targets[next];
        next = next === ping[0] ? ping[1] : ping[0];
      }
      return cur;
    };
    let cur = run(layers, [1, 2]);
    if (opts.mix && opts.mix.t > 0.001 && this.targets.length >= 5) {
      // The second look gets the same lens, then the two finished pictures are mixed.
      const other = run([...(opts.lens ?? []), ...opts.mix.layers], [3, 4]);
      const mp = this.program("mix", () => MIX_FRAG);
      gl.useProgram(mp.program);
      this.bindTex(0, cur.tex);
      this.bindTex(1, other.tex);
      gl.uniform1i(this.u(mp, "u_a"), 0);
      gl.uniform1i(this.u(mp, "u_b"), 1);
      gl.uniform1f(this.u(mp, "u_t"), Math.min(1, opts.mix.t));
      // Write into a target that is neither input: if the first look ended in 1 the other ended in 3 or 4, so 2 is free,
      // otherwise 1 is.
      const dst = cur === this.targets[1] ? this.targets[2] : this.targets[1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      this.draw();
      cur = dst;
    }

    // 3) overlays on a 2D canvas, refreshed when something visible changes
    const date = opts.date ?? new Date();
    const hasOverlay = overlays.length > 0;
    if (hasOverlay) {
      // Redrawn and re-uploaded only when it would look different: every second only if it shows seconds.
      const text = this.overlayText(opts.preset?.overlays, overlays);
      const key = `${text}|${opts.lcd}|${w}x${h}|${date.toDateString()}|${date.getHours()}:${date.getMinutes()}|${text.includes("ss") ? date.getSeconds() : ""}|${Math.floor(time / 10)}`;
      if (key !== this.overlayKey) {
        const ctx = this.overlayCanvas.getContext("2d")!;
        drawOverlays(ctx, w, h, overlays, date);
        gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.overlayCanvas);
        this.overlayKey = key;
      }
    }

    // 4) composite to the screen canvas
    const cm = this.program("composite", () => COMPOSITE_FRAG);
    gl.useProgram(cm.program);
    this.bindTex(0, cur.tex);
    this.bindTex(1, this.targets[0].tex);
    this.bindTex(2, this.overlayTex);
    gl.uniform1i(this.u(cm, "u_tex"), 0);
    gl.uniform1i(this.u(cm, "u_base"), 1);
    gl.uniform1i(this.u(cm, "u_overlay"), 2);
    gl.uniform1f(this.u(cm, "u_intensity"), opts.preset ? opts.intensity : 0);
    gl.uniform1f(this.u(cm, "u_hasOverlay"), hasOverlay && opts.intensity > 0 ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.draw();
  }

  /** Render at full quality and return an encoded image. */
  async capture(opts: RenderOptions, time: number, type = "image/jpeg", quality = 0.92): Promise<Blob> {
    const [blob] = await this.captureMany([opts], time, type, quality);
    return blob;
  }

  /**
   * Renders several versions of the same instant and puts the viewfinder back before the screen can
   * paint, so a shot never flashes a full-size or unfiltered frame. Every render is copied off the
   * GL canvas synchronously; only the encoding happens afterwards, in parallel.
   */
  captureMany(list: RenderOptions[], time: number, type = "image/jpeg", quality = 0.92): Promise<[Blob, ...(Blob | undefined)[]]> {
    if (this.lost || this.gl.isContextLost() || !this.hasSource) return Promise.reject(new Error("Capture failed"));
    const before = this.lastFrame;
    // Set the viewfinder's own buffers aside instead of throwing them away and building them again.
    const kept = { targets: this.targets, w: this.w, h: this.h };
    this.targets = [];
    let copies: HTMLCanvasElement[] = [];
    try {
      copies = list.map((opts) => {
        this.render({ ...opts, maxSide: Math.min(this.captureCap, opts.preset?.captureSide ?? Math.max(opts.maxSide, 2048)) }, time);
        const copy = document.createElement("canvas");
        copy.width = this.canvas.width;
        copy.height = this.canvas.height;
        copy.getContext("2d")!.drawImage(this.canvas, 0, 0);
        return copy;
      });
    } finally {
      for (const t of this.targets) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fbo); }
      this.targets = kept.targets; this.w = kept.w; this.h = kept.h;
      if (kept.w) {
        this.canvas.width = kept.w; this.canvas.height = kept.h;
        this.overlayCanvas.width = kept.w; this.overlayCanvas.height = kept.h;
        this.overlayKey = "";
      }
      if (before) this.render(before.opts, before.time);
    }
    const [first, ...rest] = copies.map((copy) => new Promise<Blob>((resolve, reject) =>
      copy.toBlob((b) => {
        copy.width = 0; // give the pixels back at once rather than waiting for the collector
        if (b) resolve(b); else reject(new Error("Capture failed"));
      }, type, quality),
    ));
    // Only the first picture is essential: losing an extra copy must not lose the photo.
    return Promise.all([first, ...rest.map((p) => p.catch(() => undefined))]);
  }
}
