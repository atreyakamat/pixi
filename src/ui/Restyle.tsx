"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGrow } from "./useGrow";
import { tap } from "./feel";
import { Sheet } from "./Sheet";
import { applyLook } from "./applyLook";
import { withFilm, type CameraDef } from "./cameras";
import { FILMS, type FilmStock } from "@/presets/films";
import { rollGet } from "./rollStore";
import type { RollShot } from "./Roll";
import type { Preset } from "@/engine/types";
import { chip } from "./hw";

export interface RestyleResult { blob: Blob; camera: string; look: string; film?: string; orig?: Blob }


function draw(c: HTMLCanvasElement | null, bmp: ImageBitmap) {
  if (!c) return;
  c.width = bmp.width; c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close?.();
}

/** One look as a small picture. Renders only once it scrolls into view, so opening the sheet stays instant. */
export const LookTile = memo(function LookTile({ src, preset, id, label, on, onPick }: { src: Blob; preset: Preset; id: string; label: string; on: boolean; /** Give the same function each time, or every tile draws again. */ onPick: (id: string) => void }) {
  const box = useRef<HTMLButtonElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let dead = false;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void applyLook(src, preset, 180, () => !dead).then((b) => { if (dead) b.close?.(); else draw(cv.current, b); }).catch(() => {});
    }, { rootMargin: "120px" });
    io.observe(el);
    return () => { dead = true; io.disconnect(); };
  }, [src, preset]);
  return (
    <button ref={box} aria-pressed={on} aria-label={label} onClick={() => { tap(); onPick(id); }} className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
      <span className={`block h-[88px] w-[68px] overflow-hidden rounded-xl bg-white/[0.07] ring-2 transition-shadow ${on ? "ring-[var(--accent)]" : "ring-transparent"}`}>
        <canvas ref={cv} width={1} height={1} className="h-full w-full object-cover" />
      </span>
      <span className={`w-full truncate text-center text-[0.6875rem] ${on ? "font-semibold text-white" : "text-white/60"}`}>{label}</span>
    </button>
  );
});

/** Re-edit a photo with another camera look or film stock. The result is a new shot; the photo you started from is never touched. */
export function Restyle({ shot, cameras, quality, onClose, onSave }: { shot: RollShot | null; cameras: CameraDef[]; quality: number; onClose: () => void; onSave: (r: RestyleResult) => Promise<void> }) {
  const [src, setSrc] = useState<{ id: string; blob: Blob; clean: boolean } | null>(null);
  const [camIdx, setCamIdx] = useState(0);
  const [filmId, setFilmId] = useState<string | null>(null);
  const [tab, setTab] = useState<"looks" | "films">("looks");
  const [busy, setBusy] = useState(false);
  const big = useRef<HTMLCanvasElement>(null);
  const sid = shot?.id;

  // Prefer the clean original when the roll kept one; otherwise the look goes on top of what was saved.
  useEffect(() => {
    if (!sid || !shot) return;
    let dead = false;
    void rollGet(sid).then((it) => { if (!dead) setSrc({ id: sid, blob: it?.orig ?? shot.blob, clean: !!it?.orig }); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sid]);

  const cam = cameras[camIdx] ?? cameras[0];
  const film: FilmStock | null = FILMS.find((f) => f.id === filmId) ?? null;
  const preset = useMemo(() => (cam ? withFilm(cam.preset, film) : null), [cam, film]);
  const ready = src && src.id === sid;
  // Made once per film, so the row of looks doesn't redraw when something else changes.
  const dressed = useMemo(() => cameras.map((c) => withFilm(c.preset, film)), [cameras, film]);
  const stocked = useMemo(() => (cam ? FILMS.map((f) => withFilm(cam.preset, f)) : []), [cam]);
  const pickCam = useCallback((id: string) => setCamIdx(Math.max(0, cameras.findIndex((c) => c.preset.id === id))), [cameras]);
  const [drawn, endRef, moreLeft] = useGrow(cameras.length, 14, "400px");

  useEffect(() => {
    if (!ready || !preset) return;
    let dead = false;
    void applyLook(src.blob, preset, 760).then((b) => { if (dead) b.close?.(); else draw(big.current, b); }).catch(() => {});
    return () => { dead = true; };
  }, [ready, src, preset]);

  const save = async () => {
    if (!ready || !preset || !cam || busy) return;
    setBusy(true);
    try {
      const bmp = await applyLook(src.blob, preset, 2048);
      const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height;
      c.getContext("2d")!.drawImage(bmp, 0, 0); bmp.close?.();
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", quality));
      if (!blob) return;
      await onSave({ blob, camera: `${cam.brand} ${cam.model}`, look: cam.preset.name, film: film?.name, orig: src.clean ? src.blob : undefined });
    } finally { setBusy(false); }
  };

  return (
    <Sheet over open={!!shot} onClose={onClose} title="Restyle">
      <div className="space-y-4 px-4">
        <div className="mx-auto flex h-[34dvh] items-center justify-center overflow-hidden rounded-2xl bg-black/40">
          <canvas ref={big} aria-label="Preview of the restyled photo" role="img" className="max-h-full max-w-full" />
        </div>
        <p className="text-center text-[0.75rem] text-white/65">{src?.clean ? "Starting from the untouched original." : "This photo already has a look, so the new one goes on top of it."}</p>
        <div className="flex gap-2">
          <button aria-pressed={tab === "looks"} onClick={() => setTab("looks")} className={chip(tab === "looks")}>Looks</button>
          <button aria-pressed={tab === "films"} onClick={() => setTab("films")} className={chip(tab === "films")}>Films</button>
          {film && <button onClick={() => setFilmId(null)} className={chip(false)}>No film</button>}
        </div>
        {ready && preset && (
          <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
            {tab === "looks"
              ? <>{cameras.slice(0, drawn).map((c, i) => <LookTile key={c.preset.id} id={c.preset.id} src={src.blob} preset={dressed[i]} label={c.preset.name} on={i === camIdx} onPick={pickCam} />)}{moreLeft && <span ref={endRef} className="w-10 shrink-0" />}</>
              : FILMS.map((f, i) => <LookTile key={f.id} id={f.id} src={src.blob} preset={stocked[i]} label={f.name} on={f.id === filmId} onPick={setFilmId} />)}
          </div>
        )}
        <button disabled={!ready || busy} onClick={() => void save()} className="w-full rounded-2xl bg-white py-3.5 text-[0.9375rem] font-semibold text-black disabled:opacity-40">{busy ? "Saving…" : "Save as new photo"}</button>
      </div>
    </Sheet>
  );
}
