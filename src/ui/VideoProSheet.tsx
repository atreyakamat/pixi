"use client";
import { ANGLES, FPS_CHOICES, RES_LABEL, VIDEO_PRO_DEFAULT, shutterLabel, type ProCaps, type VideoPro, type VideoRes } from "./videoPro";

const chip = (on: boolean) => `shrink-0 rounded-full px-3.5 py-2 text-[0.8125rem] font-medium transition-colors ${on ? "bg-white text-black" : "bg-white/[0.08] text-white/80"}`;

function Row({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between pb-1.5">
        <span className="text-[0.8125rem] text-white/70">{label}</span>
        {value && <span className="text-[0.8125rem] tabular-nums text-white/45">{value}</span>}
      </div>
      {children}
    </div>
  );
}

/** A slider with an Auto switch beside it. */
function Manual({ label, value, auto, onAuto, min, max, step, v, onChange }: { label: string; value: string; auto: boolean; onAuto: (a: boolean) => void; min: number; max: number; step: number; v: number; onChange: (n: number) => void }) {
  return (
    <Row label={label} value={auto ? "Auto" : value}>
      <div className="flex items-center gap-3">
        <button aria-pressed={auto} onClick={() => onAuto(!auto)} className={chip(auto)}>Auto</button>
        <input aria-label={label} disabled={auto} type="range" min={min} max={max} step={step} value={v} onChange={(e) => onChange(+e.target.value)} className="w-full accent-[var(--accent)] disabled:opacity-30" />
      </div>
    </Row>
  );
}

/** One-tap setups. Cinema also puts the widescreen bars on; the others take them off. */
const QUICK: { id: string; label: string; hint: string; patch: Partial<VideoPro>; bars: boolean; aspect?: string }[] = [
  { id: "cinema", label: "Cinema", hint: "24 fps · 180° · 2.39 bars", patch: { fps: 24, res: "1080", mbps: 16, shutterAuto: false, angle: 180 }, bars: true },
  { id: "social", label: "Social", hint: "30 fps · 1080p", patch: { fps: 30, res: "1080", mbps: 12, shutterAuto: true }, bars: false },
  { id: "reels", label: "Reels", hint: "9:16 · 30 fps · 1080p", patch: { fps: 30, res: "1080", mbps: 14, shutterAuto: true }, bars: false, aspect: "9:16" },
  { id: "smooth", label: "Smooth", hint: "60 fps · fast action", patch: { fps: 60, res: "1080", mbps: 24, shutterAuto: true }, bars: false },
];

export function VideoProSheet({ p, set, caps, bars, onBars, onAspect }: { p: VideoPro; set: (p: VideoPro) => void; caps: ProCaps; bars?: boolean; onBars?: (on: boolean) => void; onAspect?: (id: string) => void }) {
  const up = (patch: Partial<VideoPro>) => set({ ...p, ...patch });
  const res: VideoRes[] = ["720", "1080", ...(!caps.maxWidth || caps.maxWidth >= 3800 ? (["4k"] as VideoRes[]) : [])];
  // 24, 30 and 60 are always offered. The clip is sampled from the live preview, so 60 is only smooth when the phone can
  // both capture and draw 60 frames a second; the note under the row says so when the camera reports less.
  const fps = FPS_CHOICES;
  const slow60 = !!caps.maxFps && caps.maxFps < 58;
  const anyManual = caps.exposureTime || caps.iso || caps.colorTemperature || caps.focusDistance;
  return (
    <div className="space-y-5 px-4">
      <Row label="Quick setups">
        <div className="flex gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
          {QUICK.map((q) => (
            <button key={q.id} onClick={() => { up(q.patch); onBars?.(q.bars); if (q.aspect) onAspect?.(q.aspect); }} className="shrink-0 rounded-xl bg-white/[0.07] px-3.5 py-2 text-left">
              <span className="block text-[0.8125rem] font-semibold">{q.label}</span>
              <span className="block text-[0.6875rem] text-white/45">{q.hint}</span>
            </button>
          ))}
        </div>
      </Row>
      <Row label="Resolution">
        <div className="flex gap-2">{res.map((r) => <button key={r} aria-pressed={p.res === r} onClick={() => up({ res: r })} className={chip(p.res === r)}>{RES_LABEL[r]}</button>)}</div>
      </Row>
      <Row label="Frame rate" value={p.fps === 24 ? "Cinema" : p.fps === 60 ? "Smooth" : undefined}>
        <div className="flex gap-2">{fps.map((f) => <button key={f} aria-pressed={p.fps === f} onClick={() => up({ fps: f })} className={chip(p.fps === f)}>{f}</button>)}</div>
        {p.fps === 60 && slow60 && <p className="mt-1.5 text-[0.6875rem] leading-relaxed text-white/40">This camera reports up to {Math.round(caps.maxFps!)} fps, so 60 may look the same as {Math.round(caps.maxFps!)}.</p>}
      </Row>
      {onBars && <Row label="Widescreen bars"><div className="flex gap-2"><button aria-pressed={!!bars} onClick={() => onBars(!bars)} className={chip(!!bars)}>Cinema 2.39</button></div></Row>}
      <Row label="Quality" value={`${p.mbps} Mbps`}>
        <input aria-label="Bitrate" type="range" min={4} max={40} step={1} value={p.mbps} onChange={(e) => up({ mbps: +e.target.value })} className="w-full accent-[var(--accent)]" />
      </Row>

      {caps.exposureTime && (
        <Row label="Shutter angle" value={p.shutterAuto ? "Auto" : `${p.angle}° · ${shutterLabel(p.angle, p.fps)}`}>
          <div className="flex items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
            <button aria-pressed={p.shutterAuto} onClick={() => up({ shutterAuto: !p.shutterAuto })} className={chip(p.shutterAuto)}>Auto</button>
            {ANGLES.map((a) => <button key={a} disabled={p.shutterAuto} aria-pressed={!p.shutterAuto && p.angle === a} onClick={() => up({ angle: a })} className={`${chip(!p.shutterAuto && p.angle === a)} disabled:opacity-30`}>{a}°</button>)}
          </div>
        </Row>
      )}
      {caps.iso && <Manual label="ISO" value={`${Math.round(caps.iso.min + (caps.iso.max - caps.iso.min) * p.iso)}`} auto={p.isoAuto} onAuto={(a) => up({ isoAuto: a })} min={0} max={1} step={0.01} v={p.iso} onChange={(n) => up({ iso: n })} />}
      {caps.colorTemperature && <Manual label="White balance" value={`${Math.round(p.kelvin)} K`} auto={p.wbAuto} onAuto={(a) => up({ wbAuto: a })} min={caps.colorTemperature.min} max={caps.colorTemperature.max} step={50} v={p.kelvin} onChange={(n) => up({ kelvin: n })} />}
      {caps.focusDistance && <Manual label="Focus" value={p.focus < 0.15 ? "Near" : p.focus > 0.85 ? "Far" : "Mid"} auto={p.focusAuto} onAuto={(a) => up({ focusAuto: a })} min={0} max={1} step={0.01} v={p.focus} onChange={(n) => up({ focus: n })} />}
      {!anyManual && <p className="text-[0.75rem] leading-relaxed text-white/40">This camera doesn&apos;t expose manual shutter, ISO, white balance or focus to apps, so those controls are hidden. Resolution, frame rate and quality still apply.</p>}

      <Row label="Monitoring">
        <div className="flex gap-2">
          <button aria-pressed={p.histo} onClick={() => up({ histo: !p.histo })} className={chip(p.histo)}>Histogram</button>
          <button aria-pressed={p.zebra} onClick={() => up({ zebra: !p.zebra })} className={chip(p.zebra)}>Zebra</button>
        </div>
      </Row>
      <button className={chip(false)} onClick={() => set({ ...VIDEO_PRO_DEFAULT })}>Reset all</button>
    </div>
  );
}
