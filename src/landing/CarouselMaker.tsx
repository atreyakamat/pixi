"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LAYOUTS, layoutById } from "@/ui/layoutTemplates";
import { isCarousel, layoutSize, layoutToBlob, renderLayout, type Layout } from "@/ui/layouts";
import { acceptMedia } from "@/ui/media";
import { applyLook } from "@/ui/applyLook";
import { PRESETS, presetById } from "@/presets";
import { thumbFor } from "@/ui/thumbs";
import { PanoSplit } from "@/ui/PanoSplit";
import { ScrollCanvas } from "@/ui/ScrollCanvas";
import { DEFAULTS } from "@/ui/settings";

/**
 * The carousel maker, on the web, so someone can make a post without installing anything. Looks work here too.
 *
 * It is the same layout engine the app uses — the frames are data, and this page renders them with
 * the same code — so a carousel made here is identical to one made in Pixi. Photos are read with
 * createImageBitmap and drawn to a canvas in the browser: nothing is uploaded, and there is no
 * server to upload to.
 */

const IG_PER_POST = 20;
const MAX_PHOTOS = 60;

interface Pic { id: string; bmp: ImageBitmap; blob: Blob; url: string }

export function CarouselMaker() {
  const [pics, setPics] = useState<Pic[]>([]);
  const [frameId, setFrameId] = useState("ca-instant");
  const [page, setPage] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [lookId, setLookId] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  /** A look chosen for one page only, by photo id. A page not listed follows the look chosen for every page. */
  const [pageLooks, setPageLooks] = useState<Record<string, string | null>>({});
  const [scope, setScope] = useState<"all" | "page">("all");
  /** Photo ids left out of the download, so one page can be re-saved after a small change. */
  const [left, setLeft] = useState<string[]>([]);
  const [pano, setPano] = useState(false);
  const [scrollOpen, setScrollOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Photos run through the chosen look, made once each and kept until the look changes. */
  const litCache = useRef(new Map<string, Promise<ImageBitmap>>());
  const fileRef = useRef<HTMLInputElement>(null);

  const frames = useMemo(() => LAYOUTS.filter(isCarousel), []);
  const tpl: Layout = useMemo(() => layoutById(frameId), [frameId]);
  const pages = Math.max(1, pics.length);
  const posts = Math.ceil(pages / IG_PER_POST);

  // Revoke the preview urls when the photos change, or a long session leaks every one of them.
  useEffect(() => () => { pics.forEach((p) => URL.revokeObjectURL(p.url)); }, [pics]);


  const lit = useCallback((pic: Pic): Promise<ImageBitmap> => {
    const id = pic.id in pageLooks ? pageLooks[pic.id] : lookId;
    const preset = id ? presetById(id) : null;
    if (!preset) return Promise.resolve(pic.bmp);
    const k = `${pic.id}|${preset.id}`;
    let h = litCache.current.get(k);
    if (!h) { h = applyLook(pic.blob, preset, 1600); litCache.current.set(k, h); }
    return h;
  }, [lookId, pageLooks]);
  useEffect(() => () => { litCache.current.forEach((h) => void h.then((b) => b.close()).catch(() => {})); litCache.current.clear(); }, [lookId, pageLooks]);

  // A small preview of each look on the first photo, made on demand so the list costs nothing until opened.
  const cur = pics[Math.min(page, pics.length - 1)];
  const chosenLook = scope === "page" && cur ? (cur.id in pageLooks ? pageLooks[cur.id] : lookId) : lookId;
  const chooseLook = (id: string | null) => {
    if (scope === "page" && cur) setPageLooks((m) => ({ ...m, [cur.id]: id }));
    else { setLookId(id); setPageLooks({}); }
  };
  const shelf = useMemo(() => PRESETS.slice(0, 24), []);
  useEffect(() => {
    let dead = false;
    void (async () => {
      for (const pr of shelf) {
        if (dead) return;
        const u = await thumbFor(pr).catch(() => "");
        if (u && !dead) setThumbs((t) => (t[pr.id] ? t : { ...t, [pr.id]: u }));
      }
    })();
    return () => { dead = true; };
  }, [shelf]);

  const drawToken = useRef(0);
  const draw = useCallback(async () => {
    const c = canvasRef.current;
    if (!c) return;
    const token = ++drawToken.current;
    const i = Math.min(page, pages - 1);
    const pic = pics[i];
    const photos = await Promise.all(tpl.slots.map(async (_, n) => {
      // A panorama frame needs the first photo; every other frame draws the page's own.
      const p = tpl.slots[n]?.pan ? pics[0] : pics[i + n] ?? pic;
      if (!p) return null;
      const b = await lit(p);
      return { src: b, w: b.width, h: b.height };
    }));
    if (token !== drawToken.current) return; // a newer draw superseded this one
    renderLayout(c, { template: tpl, photos, values, scale: 1, placeholder: true, slide: { index: i + 1, total: pages } });
  }, [tpl, pics, page, pages, values, lit]);

  useEffect(() => { void draw(); }, [draw]);

  const add = async (files: FileList | null) => {
    const list = Array.from(files ?? []).slice(0, MAX_PHOTOS);
    if (!list.length) return;
    setBusy(`Reading ${list.length} ${list.length === 1 ? "photo" : "photos"}…`);
    const next: Pic[] = [];
    let skipped = 0;
    for (const f of list) {
      // The same byte check the app uses: a renamed file is refused rather than half-drawn.
      const m = await acceptMedia(f);
      if (!m || m.kind !== "photo") { skipped++; continue; }
      try {
        const bmp = await createImageBitmap(m.blob);
        next.push({ id: `${f.name}-${f.size}-${next.length}`, bmp, blob: m.blob, url: URL.createObjectURL(m.blob) });
      } catch { skipped++; }
    }
    setPics((prev) => [...prev, ...next].slice(0, MAX_PHOTOS));
    setBusy("");
    setNote(next.length
      ? `${next.length} added${skipped ? `, ${skipped} couldn't be read` : ""}`
      : "None of those could be read. JPEG, PNG and WebP work.");
  };

  /** Saves a set of blobs as numbered downloads, in order. */
  const download = async (blobs: Blob[], extension: string) => {
    for (let i = 0; i < blobs.length; i++) {
      const url = URL.createObjectURL(blobs[i]);
      const a = document.createElement("a");
      a.href = url; a.download = `pixi-pano-${String(i + 1).padStart(2, "0")}.${extension}`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      await new Promise((r) => setTimeout(r, 120));
    }
  };

  /** A video of the carousel scrolling past, one page after another: what some people post as a reel. Recorded in the browser. */
  const scrollVideo = async () => {
    const idx = Array.from({ length: pages }, (_, i) => i).filter((i) => !(pics[i] && left.includes(pics[i].id)));
    if (idx.length < 2 || typeof MediaRecorder === "undefined") { setNote(idx.length < 2 ? "A scroll video needs at least two pages." : "This browser can't record video."); return; }
    setBusy("Making the scroll video…");
    try {
      const sc = 0.67;
      const sz = layoutSize(tpl, sc);
      const W = Math.round(sz.w), H = Math.round(sz.h);
      const frames: HTMLCanvasElement[] = [];
      for (const i of idx) {
        const c = document.createElement("canvas");
        const photos = await Promise.all(tpl.slots.map(async (_, n) => {
          const p = tpl.slots[n]?.pan ? pics[0] : pics[i + n] ?? pics[i];
          if (!p) return null;
          const b = await lit(p);
          return { src: b, w: b.width, h: b.height };
        }));
        renderLayout(c, { template: tpl, photos, values, scale: sc, slide: { index: i + 1, total: pages } });
        frames.push(c);
      }
      const out = document.createElement("canvas"); out.width = W; out.height = H;
      const g = out.getContext("2d")!;
      const type = ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
      const rec = new MediaRecorder(out.captureStream(30), type ? { mimeType: type, videoBitsPerSecond: 6_000_000 } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const done = new Promise<void>((r) => { rec.onstop = () => r(); });
      const HOLD = 1.1, MOVE = 0.55, total = frames.length * HOLD + (frames.length - 1) * MOVE;
      rec.start();
      const t0 = performance.now();
      await new Promise<void>((res) => {
        const tick = () => {
          const t = (performance.now() - t0) / 1000;
          if (t >= total) { res(); return; }
          // Each page holds, then slides to the next with an ease.
          const slot = HOLD + MOVE;
          const k = Math.min(frames.length - 1, Math.floor(t / slot));
          const into = t - k * slot;
          const m = into > HOLD ? Math.min(1, (into - HOLD) / MOVE) : 0;
          const e = m < 0.5 ? 2 * m * m : 1 - Math.pow(-2 * m + 2, 2) / 2;
          g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
          g.drawImage(frames[k], -e * W, 0, W, H);
          if (k + 1 < frames.length && e > 0) g.drawImage(frames[k + 1], (1 - e) * W, 0, W, H);
          requestAnimationFrame(tick);
        };
        tick();
      });
      rec.stop(); await done;
      const blob = new Blob(chunks, { type: type.split(";")[0] || "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `pixi-scroll.${type.startsWith("video/mp4") ? "mp4" : "webm"}`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setNote("Scroll video downloaded");
    } catch { setNote("The scroll video didn't finish. Try fewer pages."); }
    setBusy("");
  };

  const exportAll = async () => {
    if (!pics.length) return;
    setBusy("Making your pages…");
    const made: Blob[] = [];
    try {
      const out = Array.from({ length: pages }, (_, i) => i).filter((i) => !(pics[i] && left.includes(pics[i].id)));
      for (const [k, i] of out.entries()) {
        const c = document.createElement("canvas");
        const photos = await Promise.all(tpl.slots.map(async (_, n) => {
          const p = tpl.slots[n]?.pan ? pics[0] : pics[i + n] ?? pics[i];
          if (!p) return null;
          const b = await lit(p);
          return { src: b, w: b.width, h: b.height };
        }));
        renderLayout(c, { template: tpl, photos, values, scale: 1, slide: { index: i + 1, total: pages } });
        made.push(await layoutToBlob(c, "image/jpeg", 0.94));
        setBusy(`Making your pages… ${k + 1} of ${out.length}`);
      }
      // One download per page, numbered, so they stay in order in the phone's picker.
      for (let i = 0; i < made.length; i++) {
        const url = URL.createObjectURL(made[i]);
        const a = document.createElement("a");
        a.href = url;
        a.download = `pixi-${String(i + 1).padStart(2, "0")}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
        await new Promise((r) => setTimeout(r, 120)); // browsers drop a burst of downloads
      }
      setNote(`${made.length} ${made.length === 1 ? "page" : "pages"} downloaded${posts > 1 ? ` — that is ${posts} Instagram posts` : ""}`);
    } catch {
      setNote("Something went wrong making those pages. Try fewer photos at once.");
    }
    setBusy("");
  };

  const size = layoutSize(tpl, 1);
  const keep = pics.filter((p) => !left.includes(p.id)).length || (pics.length ? 0 : 1);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-10 text-white">
      <h1 className="text-[2rem] font-bold tracking-[-0.02em] sm:text-[2.5rem]">Carousel maker</h1>
      <p className="mt-2 max-w-xl text-[0.9375rem] leading-relaxed text-white/55">
        Make a swipeable Instagram post from your photos. Thirty frames, no account, and nothing is
        uploaded — your photos are drawn in this browser and never leave your device.
      </p>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section>
          <div className="relative overflow-hidden rounded-2xl bg-white/[0.04] p-4">
            <canvas ref={canvasRef} className="mx-auto block h-auto w-full max-w-[420px] rounded-lg"
              style={{ aspectRatio: `${size.w} / ${size.h}` }} aria-label={`Page ${Math.min(page + 1, pages)} of ${pages}`} />
            {busy && (
              <div role="status" className="absolute inset-0 flex items-center justify-center bg-black/55">
                <span className="rounded-full bg-black/80 px-4 py-2 text-[0.8125rem]">{busy}</span>
              </div>
            )}
          </div>

          {pics.length > 1 && (
            <div className="mt-3 flex items-center justify-center gap-2">
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page <= 0}
                aria-label="Previous page" className="rounded-full bg-white/[0.08] px-4 py-2 text-[0.875rem] disabled:opacity-30">←</button>
              <span className="tabular-nums text-[0.8125rem] text-white/50">{Math.min(page + 1, pages)} / {pages}</span>
              <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1}
                aria-label="Next page" className="rounded-full bg-white/[0.08] px-4 py-2 text-[0.875rem] disabled:opacity-30">→</button>
              {cur && (
                <button onClick={() => setLeft((a) => (a.includes(cur.id) ? a.filter((x) => x !== cur.id) : [...a, cur.id]))} aria-pressed={left.includes(cur.id)}
                  className={`rounded-full px-3.5 py-2 text-[0.8125rem] font-semibold ${left.includes(cur.id) ? "bg-[var(--accent)] text-black" : "bg-white/[0.08]"}`}>{left.includes(cur.id) ? "Left out" : "Save it"}</button>
              )}
            </div>
          )}
        </section>

        <section className="space-y-6">
          <div>
            <h2 className="pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/35">Photos</h2>
            <button onClick={() => fileRef.current?.click()}
              className="w-full rounded-2xl bg-white py-3 text-[0.9375rem] font-semibold text-black">
              {pics.length ? "Add more photos" : "Choose photos"}
            </button>
            <button onClick={() => setPano(true)} className="mt-2 w-full rounded-2xl bg-white/[0.08] py-3 text-[0.9375rem] font-medium">Split one panorama into slices</button>
            <button onClick={() => setScrollOpen(true)} className="mt-2 w-full rounded-2xl bg-[var(--accent)] py-3 text-[0.9375rem] font-semibold text-black">Scroll canvas: photos that run across pages</button>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden
              onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
            {pics.length > 0 && (
              <>
                <p className="mt-2 text-[0.8125rem] text-white/45">
                  {pages} {pages === 1 ? "page" : "pages"}
                  {posts > 1 ? ` · ${posts} Instagram posts of ${IG_PER_POST}` : ""}
                </p>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {pics.map((p, i) => (
                    <button key={p.id} onClick={() => setPage(i)} aria-label={`Page ${i + 1}`}
                      className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg ${i === page ? "ring-2 ring-white" : "opacity-70"}`}>
                      { }
                      <img src={p.url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
                <button onClick={() => { setPics([]); setPage(0); setNote(""); }}
                  className="mt-2 text-[0.8125rem] text-white/45 underline-offset-4 hover:underline">Clear all</button>
              </>
            )}
          </div>

          <div>
            <h2 className="pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/35">Look</h2>
            <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
              <button onClick={() => chooseLook(null)} aria-pressed={chosenLook === null}
                className={`h-16 w-14 shrink-0 rounded-lg bg-white/[0.07] text-[0.75rem] ${chosenLook === null ? "ring-2 ring-white" : "opacity-70"}`}>Original</button>
              {shelf.map((pr) => (
                <button key={pr.id} onClick={() => chooseLook(pr.id)} aria-pressed={chosenLook === pr.id} aria-label={pr.name}
                  className={`relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-white/[0.07] ${chosenLook === pr.id ? "ring-2 ring-white" : "opacity-80"}`}>
                  { }
                  {thumbs[pr.id] && <img src={thumbs[pr.id]} alt="" className="h-full w-full object-cover" />}
                </button>
              ))}
            </div>
            {pics.length > 1 && (
              <div className="mt-2 flex gap-1.5" role="group" aria-label="Apply look to">
                {(["all", "page"] as const).map((v) => (
                  <button key={v} onClick={() => setScope(v)} aria-pressed={scope === v}
                    className={`rounded-full px-3 py-1.5 text-[0.75rem] font-medium ${scope === v ? "bg-white text-black" : "bg-white/[0.08] text-white/75"}`}>{v === "all" ? "Every page" : `Page ${Math.min(page + 1, pages)} only`}</button>
                ))}
              </div>
            )}
            <p className="mt-2 text-[0.8125rem] text-white/45">{chosenLook ? `${presetById(chosenLook)?.name} on ${scope === "page" ? "this page" : "every page"}` : `Pick a look to apply to ${scope === "page" ? "this page" : "every page"}.`}</p>
          </div>

          <div>
            <h2 className="pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/35">Frame</h2>
            <select value={frameId} onChange={(e) => { setFrameId(e.target.value); setValues({}); }} aria-label="Frame"
              className="w-full rounded-xl bg-white/[0.07] px-3 py-2.5 text-[0.9375rem] outline-none">
              {frames.map((t) => <option key={t.id} value={t.id} className="bg-[#17171a]">{t.name}</option>)}
            </select>
            <p className="mt-2 text-[0.8125rem] leading-relaxed text-white/45">{tpl.blurb}</p>
          </div>

          {(tpl.fields ?? []).length > 0 && (
            <div>
              <h2 className="pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/35">Text</h2>
              <div className="space-y-2.5">
                {(tpl.fields ?? []).map((fd) => (
                  <label key={fd.key} className="block">
                    <span className="mb-1 block text-[0.75rem] text-white/45">{fd.label}</span>
                    <input value={values[fd.key] ?? fd.def} maxLength={fd.max}
                      onChange={(e) => setValues((v) => ({ ...v, [fd.key]: e.target.value }))}
                      className="w-full rounded-xl bg-white/[0.07] px-3 py-2.5 text-[0.9375rem] outline-none" />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div>
            <button onClick={() => void exportAll()} disabled={!pics.length || !keep || !!busy}
              className="w-full rounded-2xl bg-[var(--accent)] py-3.5 text-[0.9375rem] font-semibold text-black disabled:opacity-35">
              {pics.length ? `Download ${keep === pages ? pages : `${keep} of ${pages}`} ${pages === 1 ? "page" : "pages"}` : "Add photos to start"}
            </button>
            <button onClick={() => void scrollVideo()} disabled={pics.length < 2 || !!busy}
              className="mt-2 w-full rounded-2xl bg-white/[0.08] py-3 text-[0.9375rem] font-medium disabled:opacity-35">Download as scroll video</button>
            {note && <p aria-live="polite" className="mt-2 text-[0.8125rem] text-white/55">{note}</p>}
            <p className="mt-3 text-[0.75rem] leading-relaxed text-white/35">
              Pages download one by one, numbered in order. Upload them to Instagram in that order and
              the carousel reads the way you built it.
            </p>
          </div>
        </section>
      </div>
      {scrollOpen && <ScrollCanvas photos={[]} looks={PRESETS.slice(0, 60).map((l) => ({ id: l.id, name: l.name, preset: l }))} settings={DEFAULTS} onClose={() => setScrollOpen(false)} onExport={download} onShare={download} download />}
      {pano && <PanoSplit photos={[]} settings={DEFAULTS} onClose={() => setPano(false)} onExport={download} onShare={download} download />}
    </main>
  );
}
