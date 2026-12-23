/**
 * Turns finished carousel pages into a short video: each page holds, then cross-fades into the next.
 * Frame-exact MP4 through WebCodecs where the phone has an H.264 encoder, else a live recording.
 */
export interface SlideshowResult { blob: Blob; ext: "mp4" | "webm" }

const FPS = 30;

async function decode(blobs: Blob[]) {
  return Promise.all(blobs.map((b) => createImageBitmap(b)));
}

/** Draws the frame at time t (seconds): page i, fading into page i+1 over the last `fade` seconds of its hold. */
function frameAt(g: CanvasRenderingContext2D, pics: ImageBitmap[], w: number, h: number, t: number, hold: number, fade: number) {
  const per = hold + fade;
  const i = Math.min(pics.length - 1, Math.floor(t / per));
  const into = t - i * per;
  const fit = (b: ImageBitmap, alpha: number) => {
    const k = Math.min(w / b.width, h / b.height);
    const dw = b.width * k, dh = b.height * k;
    g.globalAlpha = alpha;
    g.drawImage(b, (w - dw) / 2, (h - dh) / 2, dw, dh);
  };
  g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  fit(pics[i], 1);
  if (i < pics.length - 1 && into > hold) fit(pics[i + 1], Math.min(1, (into - hold) / fade));
  g.globalAlpha = 1;
}

export async function pagesToVideo(blobs: Blob[], hold = 1.6, fade = 0.4, onProgress?: (f: number) => void): Promise<SlideshowResult> {
  const pics = await decode(blobs);
  try {
    // Even sizes, at most 1080 wide, keep every H.264 encoder happy.
    const k = Math.min(1, 1080 / pics[0].width);
    const w = Math.round((pics[0].width * k) / 2) * 2, h = Math.round((pics[0].height * k) / 2) * 2;
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d")!;
    const total = pics.length * hold + (pics.length - 1) * fade;
    const exact = await encodeExact(cv, g, pics, w, h, total, hold, fade, onProgress).catch(() => null);
    return exact ?? (await recordLive(cv, g, pics, w, h, total, hold, fade, onProgress));
  } finally { pics.forEach((p) => p.close()); }
}

async function encodeExact(cv: HTMLCanvasElement, g: CanvasRenderingContext2D, pics: ImageBitmap[], w: number, h: number, total: number, hold: number, fade: number, onProgress?: (f: number) => void): Promise<SlideshowResult | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  const cfg: VideoEncoderConfig = { codec: "avc1.640028", width: w, height: h, bitrate: 6_000_000, framerate: FPS };
  if (!(await VideoEncoder.isConfigSupported(cfg)).supported) return null;
  const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, fastStart: "in-memory", video: { codec: "avc", width: w, height: h } });
  let failure: unknown = null;
  const enc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => { failure = e; } });
  enc.configure(cfg);
  const frames = Math.round(total * FPS);
  for (let i = 0; i < frames; i++) {
    if (failure) throw failure;
    frameAt(g, pics, w, h, i / FPS, hold, fade);
    const vf = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    enc.encode(vf, { keyFrame: i % (FPS * 2) === 0 });
    vf.close();
    onProgress?.(i / frames);
    while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
    if (i % 12 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  await enc.flush(); enc.close();
  if (failure) throw failure;
  muxer.finalize();
  onProgress?.(1);
  return { blob: new Blob([target.buffer], { type: "video/mp4" }), ext: "mp4" };
}

async function recordLive(cv: HTMLCanvasElement, g: CanvasRenderingContext2D, pics: ImageBitmap[], w: number, h: number, total: number, hold: number, fade: number, onProgress?: (f: number) => void): Promise<SlideshowResult> {
  if (typeof MediaRecorder === "undefined") throw new Error("no recorder");
  const type = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
  const rec = new MediaRecorder(cv.captureStream(FPS), type ? { mimeType: type, videoBitsPerSecond: 6_000_000 } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((r) => { rec.onstop = () => r(); });
  frameAt(g, pics, w, h, 0, hold, fade);
  rec.start();
  const t0 = performance.now();
  await new Promise<void>((res) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= total) { res(); return; }
      frameAt(g, pics, w, h, t, hold, fade); onProgress?.(t / total);
      requestAnimationFrame(tick);
    };
    tick();
  });
  rec.stop(); await stopped;
  const mp4 = type.startsWith("video/mp4");
  return { blob: new Blob(chunks, { type: mp4 ? "video/mp4" : "video/webm" }), ext: mp4 ? "mp4" : "webm" };
}
