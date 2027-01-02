"use client";
import { previewShutter, type SoundMode } from "./feel";
import { forgetLearned } from "./tier";
import { appVersion } from "./version";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { I } from "./icons";
import { press, smooth, snappy, tap } from "./motion";
import { DEFAULTS, type Settings as S } from "./prefs";
import { rollClear, rollSize } from "./rollStore";
import { BackupTooBig, backupRoll, keepStorage, restoreRoll, storageEstimate } from "./backup";
import { exportDocument } from "./native";
import { BUDGET, report } from "./perf";
import { isNative, appLabel } from "./native";
import { StudioSendPanel } from "./StudioSend";
import { canPickFolder, loadSaveTarget, pickFolder, saveSaveTarget } from "./saveTarget";
import { cameraState, locationState, micState, type PermState, requestLocation, requestMedia, settingsPath } from "./permissions";
import { copyCameraInfo } from "./cameraDiag";
import { buildReport, mailtoFor, SUPPORT_EMAIL } from "./report";
import { shareText } from "./native";
import { LANGS, setLang, useLang } from "./i18n";
import type { RollShot } from "./Roll";
import { bytesLabel, copyText, rollStats } from "./meta";
import { askMotion } from "./Level";
import { useBack } from "./back";
import { backupReminderOn, canSchedule, setBackupReminder } from "./notify";
import { readVaultQr, vaultQrUrl } from "./vaultQr";
import { ERR, forgetBackups, loadVault, markBackedUp, normalizeCode, newCode, prettyCode, saveVault, vaultAvailable, vaultDestroy, vaultGet, vaultList, vaultPut } from "@/landing/vault";
import { rollImportMany } from "./rollStore";

const mb = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

export function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  const { t } = useLang();
  return (
    <section>
      <h2 className="px-5 pb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-white/55">{t(title)}</h2>
      <div className="mx-4 divide-y divide-white/[0.06] overflow-hidden rounded-[18px] bg-white/[0.05]">{children}</div>
      {note && <p className="px-5 pt-2 text-[0.75rem] leading-relaxed text-white/55">{note}</p>}
    </section>
  );
}

function PerfRows() {
  const [r] = useState(report);
  if (!r.frames) return <Row label="No measurements yet" sub="Open the camera for a few seconds first" />;
  const mark = (v: number, max: number) => (v && v <= max ? " ✓" : "");
  return (
    <>
      <Row label="Viewfinder" sub={`${r.fps} fps · median ${r.medianMs} ms${mark(r.medianMs, BUDGET.frameMs + 0.5)} · 95th ${r.p95Ms} ms · ${r.jank} stutters in ${r.frames} frames`} />
      <Row label="Shutter" sub={r.feedbackMs ? `On screen in ${r.feedbackMs} ms${mark(r.feedbackMs, BUDGET.feedbackMs)} · in your roll in ${r.savedMs || "–"} ms${mark(r.savedMs, BUDGET.savedMs)}` : "Take a photo to measure"} />
    </>
  );
}

function ReportGroup({ say }: { say: (m: string) => void }) {
  const [what, setWhat] = useState("");
  const [cam, setCam] = useState(false);
  const [busy, setBusy] = useState(false);
  const send = async (mail: boolean) => {
    tap(); setBusy(true);
    try {
      const text = await buildReport(what, cam);
      if (mail && SUPPORT_EMAIL) { window.location.href = mailtoFor(text); }
      else {
        const r = await shareText(text, "Pixi problem report");
        say(r === "copied" ? "Report copied. Paste it into a message." : r === "failed" ? "Couldn't share it on this phone." : "Report ready to send");
      }
    } catch { say("Couldn't build the report."); }
    setBusy(false);
  };
  return (
    <Group title="Report a problem" note="Sends a short note about your phone and Pixi's settings, plus what you tell us. No photos, no location. You see it before it goes anywhere.">
      <div className="px-4 py-3">
        <textarea value={what} onChange={(e) => setWhat(e.target.value)} maxLength={600} aria-label="What went wrong" placeholder="What went wrong?"
          className="h-24 w-full rounded-lg bg-black/40 p-2 text-[0.875rem] text-white/90 placeholder:text-white/55" />
      </div>
      <Row label="Include camera details" sub="Lens labels and zoom range">
        <button role="switch" aria-checked={cam} aria-label="Include camera details" onClick={() => setCam(!cam)}
          className={`h-7 w-12 shrink-0 rounded-full transition ${cam ? "bg-[var(--accent)]" : "bg-white/20"}`}>
          <span className={`block h-6 w-6 rounded-full bg-white transition ${cam ? "translate-x-[22px]" : "translate-x-0.5"}`} />
        </button>
      </Row>
      <Row label="Send report" sub={SUPPORT_EMAIL ? "Share sheet or email" : "Opens your share sheet: WhatsApp, email, anything"}>
        <button onClick={() => void send(false)} disabled={busy} className="shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium disabled:opacity-50">{busy ? "Preparing…" : "Share"}</button>
        {SUPPORT_EMAIL && <button onClick={() => void send(true)} disabled={busy} className="ml-2 shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium disabled:opacity-50">Email</button>}
      </Row>
    </Group>
  );
}

/** Reads back exactly what this phone's browser reports for its cameras (labels, zoom range, facing),
 *  so lens detection can be tuned to real hardware instead of guessed. Copies JSON to the clipboard;
 *  falls back to an on-screen block to copy by hand if the WebView blocks clipboard writes. */
function CameraDiagGroup({ say }: { say: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [fallback, setFallback] = useState("");

  const copy = async () => {
    tap(); setBusy(true); setFallback("");
    try {
      const { ok, text } = await copyCameraInfo();
      if (ok) say("Camera info copied — paste it back to me");
      else setFallback(text);
    } catch {
      say("Couldn't read camera info on this phone.");
    }
    setBusy(false);
  };

  return (
    <Group title="Camera diagnostics" note="What this phone reports about its cameras: what the browser sees, and in the Android app what Android itself exposes (every camera id, physical lenses, focal lengths, zoom range). Tap Copy and send it along if a lens or flip looks wrong.">
      <Row label="Camera info" sub="Copies device labels and capabilities, nothing identifying">
        <button onClick={() => void copy()} disabled={busy} className="shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium disabled:opacity-50">
          {busy ? "Reading…" : "Copy"}
        </button>
      </Row>
      {fallback && (
        <div className="px-4 py-3">
          <p className="pb-1.5 text-[0.75rem] text-white/65">Clipboard was blocked — select and copy this by hand:</p>
          <textarea readOnly value={fallback} onFocus={(e) => e.currentTarget.select()}
            className="h-32 w-full rounded-lg bg-black/40 p-2 font-mono text-[0.6875rem] text-white/80" />
        </div>
      )}
    </Group>
  );
}

/** Where saved photos land, and a way to change it. Android only; elsewhere there is no choice. */
function WhereGroup({ say }: { say: (m: string) => void }) {
  const [target, setTarget] = useState<ReturnType<typeof loadSaveTarget>>(null);
  const [checking, setChecking] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is read after mount
  useEffect(() => { setTarget(loadSaveTarget()); }, []);
  if (!canPickFolder()) return null;

  const choose = async () => {
    setChecking(true);
    try {
      const t = await pickFolder();
      if (t) { setTarget(t); say(`Photos will be saved to ${t.label}`); }
    } catch { say("That folder couldn't be used. Pixi will keep saving to your gallery."); }
    setChecking(false);
  };
  const clear = () => { saveSaveTarget(null); setTarget(null); say("Photos will go to your gallery"); };

  return (
    <Group title="Where photos go" note={target
      ? "Pixi can write only to this one folder. Move or delete it and Pixi will ask you to pick again."
      : "Without a folder, photos go to a Pixi album in your gallery."}>
      <Row label={target ? target.label : "Your gallery"} sub={target ? "The folder you picked" : "A Pixi album"}>
        <button onClick={() => { tap(); void choose(); }} disabled={checking}
          className="shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium disabled:opacity-50">
          {target ? "Change" : "Choose"}
        </button>
      </Row>
      {target && (
        <Row label="Use my gallery instead">
          <button onClick={() => { tap(); clear(); }} className="shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium">Switch</button>
        </Row>
      )}
    </Group>
  );
}

/** Each permission, what it is for, and what to do when it has been refused. */
function PermissionsGroup() {
  const [cam, setCam] = useState<PermState>("unknown");
  const [mic, setMic] = useState<PermState>("unknown");
  const [loc, setLoc] = useState<PermState>("unknown");
  const refresh = () => { void cameraState().then(setCam); void micState().then(setMic); void locationState().then(setLoc); };
  // The states come from the platform asynchronously, so they land after mount by nature.
  useEffect(refresh, []);

  const word = (s: PermState) => (s === "granted" ? "Allowed" : s === "denied" ? "Blocked" : s === "prompt" ? "Not asked yet" : "Not checked");
  const ask = async (kind: "camera" | "microphone") => {
    tap();
    await requestMedia(kind);
    refresh();
  };
  const askLocation = async () => {
    tap();
    await requestLocation();
    refresh();
  };

  return (
    <Group title="Permissions" note={cam === "denied" || mic === "denied" || loc === "denied"
      ? `A blocked permission can only be changed by your phone: ${settingsPath()}.`
      : "Pixi asks for these only when a feature needs them, and works without them."}>
      <Row label="Camera" sub={`${word(cam)} · the viewfinder`}>
        {cam !== "granted" && (
          <button onClick={() => void ask("camera")} className="shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium">
            {cam === "denied" ? "How to fix" : "Allow"}
          </button>
        )}
      </Row>
      <Row label="Microphone" sub={`${word(mic)} · sound in videos`}>
        {mic !== "granted" && (
          <button onClick={() => void ask("microphone")} className="shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium">
            {mic === "denied" ? "How to fix" : "Allow"}
          </button>
        )}
      </Row>
      <Row label="Location" sub={`${word(loc)} · roughly where a shot was taken`}>
        {loc !== "granted" && (
          <button onClick={() => void askLocation()} className="shrink-0 rounded-full bg-white/[0.12] px-3.5 py-1.5 text-[0.8125rem] font-medium">
            {loc === "denied" ? "How to fix" : "Allow"}
          </button>
        )}
      </Row>
    </Group>
  );
}

export function Row({ label, sub, children }: { label: string; sub?: string; children?: React.ReactNode }) {
  const { t } = useLang();
  return (
    // Wraps at large text sizes: the control drops under its label instead of squeezing it.
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 px-4 py-3">
      <div className="min-w-[9.5rem] flex-1">
        <div className="text-[0.9375rem]">{t(label)}</div>
        {sub && <div className="mt-0.5 text-[0.75rem] leading-snug text-white/60">{sub}</div>}
      </div>
      {children}
    </div>
  );
}

/** The monthly nudge to back up, as a local notification on the first of each month. Off unless turned on. */
function BackupReminder() {
  const [on, setOn] = useState(backupReminderOn);
  return (
    <Row label="Monthly backup reminder" sub={on ? "On the 1st of each month" : "Off"}>
      <Toggle on={on} label="Monthly backup reminder" onChange={(v) => { setOn(v); void setBackupReminder(v).then(setOn); }} />
    </Row>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => { tap(); onChange(!on); }}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 ${on ? "bg-[var(--accent)]" : "bg-white/15"}`}>
      <motion.span layout transition={snappy} className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow" style={{ left: on ? 22 : 2 }} />
    </button>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex shrink-0 rounded-lg bg-white/[0.08] p-[3px]">
      {options.map(([v, l]) => (
        <button key={v} onClick={() => { tap(); onChange(v); }} className="relative whitespace-nowrap rounded-[7px] px-3 py-1 text-[0.8125rem] font-medium">
          {value === v && <motion.span layoutId={`seg-${options.map((o) => o[0]).join()}`} className="absolute inset-0 rounded-[7px] bg-white/[0.16]" transition={smooth} />}
          <span className={`relative ${value === v ? "text-white" : "text-white/55"}`}>{l}</span>
        </button>
      ))}
    </div>
  );
}

/** Pixi meta: a read-only summary of the roll, worked out on this phone. Nothing is sent anywhere. */
function MetaGroup({ roll, say }: { roll: RollShot[]; say: (m: string) => void }) {
  const st = rollStats(roll);
  const day = (t?: number) => (t ? new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");
  const fav = (v?: [string, number]) => (v ? `${v[0]} · ${v[1]}` : "—");
  return (
    <Group title="Pixi meta" note="Worked out on this phone from your roll. Nothing here is uploaded or shared.">
      <Row label="Shots" sub={`${st.photos} photos · ${st.videos} videos · ${st.liked} liked`}><span className="text-[0.875rem] text-white/60">{st.total}</span></Row>
      <Row label="Space used" sub="Photos and videos kept in Pixi"><span className="text-[0.875rem] text-white/60">{bytesLabel(st.bytes)}</span></Row>
      <Row label="Most used look" sub={fav(st.topLook)} />
      <Row label="Most used film" sub={fav(st.topFilm)} />
      <Row label="Most used camera" sub={fav(st.topCamera)} />
      <Row label="Roll span" sub={`${day(st.first)} to ${day(st.last)}`} />
      <Row label="Copy summary" sub="Copies these numbers as text">
        <button onClick={async () => { tap(); say((await copyText(JSON.stringify(st, null, 2))) ? "Summary copied" : "Couldn't copy"); }} className="rounded-full bg-[var(--hw-chip)] hw-edge px-3.5 py-1.5 text-[0.8125rem] font-medium">Copy</button>
      </Row>
    </Group>
  );
}

/**
 * Cloud backup, web only. Off until someone turns it on. There is no sign-in: a random vault code is made here and is the key.
 * Photos are saved in a private vault under that code, up to 60 photos / 40 MB, and can be restored on any browser with the code.
 */
/** The vault code as a QR picture, so it can be saved by screenshot or printed. */
function VaultQr({ code }: { code: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let dead = false; void vaultQrUrl(code).then((u) => { if (!dead) setUrl(u); }).catch(() => { if (!dead) setUrl(null); }); return () => { dead = true; }; }, [code]);
  if (!url) return null;
  return (
    <div className="flex flex-col items-center gap-1.5">
      { }
      <img data-pixi="vault-qr" src={url} alt="QR code for your vault code" className="h-40 w-40 rounded-xl" />
      <p className="text-center text-[0.75rem] text-white/60">Same as the code: anyone who has this picture can open your vault. Screenshot it and keep it private.</p>
    </div>
  );
}

function VaultGroup({ roll, say, onRestored }: { roll: RollShot[]; say: (m: string) => void; onRestored: () => void }) {
  const [v, setV] = useState(() => loadVault());
  const [fresh, setFresh] = useState<string | null>(null); // a code just made, shown until it is acknowledged
  const [entry, setEntry] = useState("");
  const [shown, setShown] = useState(false);
  const qrRef = useRef<HTMLInputElement>(null);
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState("");
  useEffect(() => {
    let dead = false;
    if (v) void vaultList(v.code).then((l) => { if (!dead) setCount(l ? l.length : null); });
    return () => { dead = true; };
  }, [v]);
  const apply = (next: { code: string; auto: boolean } | null) => { saveVault(next); setV(next); setCount(null); };

  const backUpAll = async () => {
    if (!v || busy) return;
    const photos = roll.filter((r) => r.kind === "photo");
    if (!photos.length) { say("No photos in your roll yet"); return; }
    let done = 0, failed = "";
    for (const [i, p] of photos.entries()) {
      setBusy(`Backing up ${i + 1}/${photos.length}…`);
      const r = await vaultPut(v.code, p.id, p.blob, { created: p.created, look: p.look, camera: p.camera, film: p.film, ext: p.ext });
      if (r.ok) done++; else { failed = ERR[r.error] ?? ""; if (r.error === "vault_full" || r.error === "busy" || r.error === "offline") break; }
    }
    setBusy("");
    say(failed ? `${done} backed up. ${failed}` : `${done} ${done === 1 ? "photo" : "photos"} backed up`);
    void vaultList(v.code).then((l) => setCount(l ? l.length : null));
  };

  const restoreAll = async () => {
    if (!v || busy) return;
    const list = await vaultList(v.code);
    if (!list) { say(ERR.offline); return; }
    const have = new Set(roll.map((r) => r.id));
    const want = list.filter((x) => !have.has(x.id));
    if (!want.length) { say("Everything in your vault is already here"); return; }
    const items = [];
    for (const [i, x] of want.entries()) {
      setBusy(`Restoring ${i + 1}/${want.length}…`);
      const blob = await vaultGet(v.code, x.id);
      if (blob) markBackedUp(x.id);
      if (blob) items.push({ id: x.id, kind: "photo" as const, ext: x.meta.ext ?? "jpg", blob, created: x.meta.created ?? Date.parse(x.created), camera: x.meta.camera, look: x.meta.look, film: x.meta.film });
    }
    const n = await rollImportMany(items);
    setBusy("");
    say(n ? `Restored ${n} ${n === 1 ? "photo" : "photos"}` : "Nothing could be restored");
    if (n) onRestored();
  };

  const turnOff = async () => {
    if (!v || busy) return;
    if (!window.confirm("Delete every photo in your cloud vault and turn it off? Photos on this device stay.")) return;
    setBusy("Deleting…");
    const ok = await vaultDestroy(v.code);
    setBusy("");
    if (ok === null) { say(ERR.offline); return; }
    apply(null); forgetBackups(); say("Vault deleted");
  };

  return (
    <Group title="Cloud backup" note="Optional, and only in the browser version. No account: you get a vault code, and the code is the key. Save it somewhere safe. If you lose it, nobody can recover your photos, including us. The installed app never uploads anything.">
      {!v && !fresh && (
        <>
          <Row label="Turn on cloud backup" sub="Saves a copy of your photos (up to 60 or 40 MB) under a private code">
            <button onClick={() => { tap(); setFresh(newCode()); }} className="rounded-full bg-white px-3.5 py-1.5 text-[0.8125rem] font-semibold text-black">Start</button>
          </Row>
          <div className="flex items-center gap-2 px-4 py-3">
            <input aria-label="Vault code" value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="Already have a code?" autoCapitalize="characters" spellCheck={false}
              className="min-w-0 flex-1 rounded-xl bg-white/[0.07] px-3 py-2 text-[0.875rem] uppercase tracking-wider outline-none" />
            <input ref={qrRef} data-pixi="vault-qr-file" type="file" accept="image/*" hidden onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              const c = await readVaultQr(f);
              if (c) { setEntry(prettyCode(c)); say("Code read from the picture. Tap Use."); } else say("No Pixi vault QR found in that picture. Try a clearer screenshot.");
            }} />
            <button aria-label="Read the code from a QR picture" onClick={() => { tap(); qrRef.current?.click(); }} className="rounded-full bg-[var(--hw-chip)] hw-edge px-3 py-2 text-[0.8125rem] font-medium">Scan QR</button>
            <button disabled={normalizeCode(entry).length < 20} onClick={async () => {
              tap(); const code = normalizeCode(entry);
              const l = await vaultList(code);
              if (l === null) { say(ERR.offline); return; }
              if (!l.length) { say("No vault with that code. Check it and try again."); return; }
              apply({ code, auto: true }); setEntry(""); say(`Vault found: ${l.length} ${l.length === 1 ? "photo" : "photos"}`);
            }} className="rounded-full bg-[var(--hw-chip)] hw-edge px-3.5 py-2 text-[0.8125rem] font-medium disabled:opacity-35">Use</button>
          </div>
        </>
      )}
      {fresh && (
        <div className="space-y-3 px-4 py-4">
          <p className="text-[0.8125rem] text-white/60">This is your vault code. Write it down or copy it now. It is shown here only once and cannot be recovered.</p>
          <p data-pixi="vault-code" className="lcd select-all rounded-xl bg-white/[0.07] px-3 py-3 text-center text-[1rem] tracking-[0.12em]">{prettyCode(fresh)}</p>
          <VaultQr code={fresh} />
          <div className="flex gap-2">
            <button onClick={async () => { tap(); say((await copyText(prettyCode(fresh))) ? "Code copied" : "Couldn't copy"); }} className="flex-1 rounded-full bg-[var(--hw-chip)] hw-edge py-2.5 text-[0.875rem] font-medium">Copy code</button>
            <button onClick={() => { tap(); apply({ code: fresh, auto: true }); setFresh(null); setShown(false); }} className="flex-1 rounded-full bg-white py-2.5 text-[0.875rem] font-semibold text-black">I&apos;ve saved it</button>
          </div>
        </div>
      )}
      {v && !fresh && (
        <>
          <Row label="Your vault" sub={count === null ? "Checking…" : `${count} ${count === 1 ? "photo" : "photos"} in the cloud`}>
            <button onClick={() => { tap(); setShown((x) => !x); }} className="rounded-full bg-[var(--hw-chip)] hw-edge px-3.5 py-1.5 text-[0.8125rem] font-medium">{shown ? "Hide code" : "Show code"}</button>
          </Row>
          {shown && <div className="space-y-3 px-4 pb-3"><p data-pixi="vault-code" className="lcd select-all text-center text-[0.9375rem] tracking-[0.12em]">{prettyCode(v.code)}</p><VaultQr code={v.code} /></div>}
          <Row label="Back up new photos automatically" sub="Each shot is copied to the vault as you take it">
            <Toggle on={v.auto} onChange={(x) => apply({ ...v, auto: x })} label="Back up new photos automatically" />
          </Row>
          <Row label="Back up my roll now" sub={busy || "Copies photos not yet in the vault"}>
            <button disabled={!!busy} onClick={() => { tap(); void backUpAll(); }} className="rounded-full bg-[var(--hw-chip)] hw-edge px-3.5 py-1.5 text-[0.8125rem] font-medium disabled:opacity-40">Back up</button>
          </Row>
          <Row label="Restore from the vault" sub="Brings back photos that are not on this device">
            <button disabled={!!busy} onClick={() => { tap(); void restoreAll(); }} className="rounded-full bg-[var(--hw-chip)] hw-edge px-3.5 py-1.5 text-[0.8125rem] font-medium disabled:opacity-40">Restore</button>
          </Row>
          <button disabled={!!busy} onClick={() => { tap(); void turnOff(); }} className="w-full px-4 py-3 text-left text-[0.9375rem] text-[var(--hw-red)]">Delete the vault and turn off…</button>
        </>
      )}
    </Group>
  );
}

export function SettingsScreen({ settings, setSettings, onClose, onCleared, onRestored, say, backCount = 0, roll = [] }:{ settings: S; setSettings: (s: S) => void; onClose: () => void; onCleared: () => void; onRestored: () => void; say: (m: string) => void; backCount?: number; roll?: RollShot[] }) {
  const { lang } = useLang();
  const [use, setUse] = useState<Awaited<ReturnType<typeof rollSize>> | null>(null);
  const [kept, setKept] = useState<boolean | null>(null);
  const [quota, setQuota] = useState<{ used: number; quota: number } | null>(null);
  const [busy, setBusy] = useState("");
  const restoreRef = useRef<HTMLInputElement>(null);
  // These helpers never reject: each reports a failure as "not granted" or "unknown".
  useEffect(() => { void keepStorage().then(setKept); void storageEstimate().then(setQuota); }, []);

  const backup = async () => {
    if (busy) return;
    tap(); setBusy("Packing…");
    try {
      const zip = await backupRoll((d, t) => setBusy(`Packing ${d}/${t}…`));
      const r = await exportDocument(zip, `pixi-backup-${new Date().toISOString().slice(0, 10)}.zip`);
      say(r.ok ? (r.where === "files" ? "Backup saved to Documents/Pixi" : "Backup downloaded") : r.reason);
    } catch (e) { say(e instanceof BackupTooBig ? e.message : "The backup didn't finish. Free some space and try again."); }
    setBusy("");
  };
  const restore = async (f: File | undefined) => {
    if (!f || busy) return;
    setBusy("Restoring…");
    try {
      const r = await restoreRoll(f, (d, t) => setBusy(`Restoring ${d}/${t}…`));
      say(r.reason ?? `Restored ${r.added} ${r.added === 1 ? "shot" : "shots"}${r.skipped ? `, skipped ${r.skipped}` : ""}`);
      if (r.added) { onRestored(); void rollSize().then(setUse); }
    } catch { say("Pixi couldn't read that backup. Pick the .zip Pixi made."); }
    setBusy("");
  };
  const [more, setMore] = useState(false);
  const [version, setVersion] = useState("");
  useEffect(() => { void appVersion().then(setVersion); }, []);
  const [confirm, setConfirm] = useState(false);
  useBack(confirm, () => setConfirm(false));
  const set = <K extends keyof S>(k: K, v: S[K]) => setSettings({ ...settings, [k]: v });
  useEffect(() => { void rollSize().then(setUse); }, []);

  return (
    <section className="pb-10">
      <header className="safe-t flex items-center justify-between px-4 pb-4 pt-3">
        <h1 className="text-[1.75rem] font-bold tracking-[-0.02em]">Settings</h1>
        <motion.button whileTap={press} transition={snappy} aria-label="Close settings" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--hw-chip)] hw-edge"><I n="close" className="h-[18px] w-[18px]" /></motion.button>
      </header>

      <div className="space-y-6">
        <Group title="Sound and touch" note="Every sound is Pixi's own. Nothing plays while your phone is on silent or vibrate, or into a video you're recording.">
          <Row label="Sounds" sub={settings.sounds === "all" ? "Shutter, dials and saves" : settings.sounds === "shutter" ? "Only the shutter" : "Silent"}>
            <Seg value={settings.sounds} onChange={(v: SoundMode) => { set("sounds", v); if (v !== "off") previewShutter(); }} options={[["all", "All"], ["shutter", "Shutter"], ["off", "Off"]]} />
          </Row>
          <Row label="Touch feedback" sub="A click for a button, a notch for a dial, a firm press for the shutter">
            <Toggle on={settings.haptics} onChange={(v) => set("haptics", v)} label="Touch feedback" />
          </Row>
          <Row label="Develop each shot" sub="The photo comes up slowly, the way an instant print does">
            <Toggle on={settings.develop} onChange={(v) => set("develop", v)} label="Develop each shot" />
          </Row>
        </Group>

        <Group title="Camera">
          <Row label="Level" sub="A line over the viewfinder that stays level with the horizon, and lights up when you are straight">
            <Toggle on={settings.level} onChange={async (v) => { if (v && !(await askMotion())) { say("Pixi can't read this phone's motion sensor, so the level can't work here."); return; } set("level", v); }} label="Level" />
          </Row>
          <Row label="Film roll" sub="Shoot 24 exposures, then develop them together. You can't peek at a shot until the roll is developed">
            <Toggle on={settings.filmRoll} onChange={(v) => set("filmRoll", v)} label="Film roll" />
          </Row>
          <Row label="Keep clean originals" sub="Saves the untouched picture next to each photo so you can restyle it later. Uses more space">
            <Toggle on={settings.keepOriginals} onChange={(v) => set("keepOriginals", v)} label="Keep clean originals" />
          </Row>
        </Group>

        <Group title="Saving" note={settings.saveMode === "auto"
          ? "Every shot is kept in Pixi and copied to your phone's gallery straight away."
          : "Shots are kept in Pixi only. Open one from the Roll and tap Save when you want it on your phone."}>
          <Row label="When you take a photo">
            <Seg value={settings.saveMode} onChange={(v) => set("saveMode", v)} options={[["auto", "Save to phone"], ["manual", "Keep in Pixi"]]} />
          </Row>
          <Row label="File type" sub={settings.format === "png" ? "Larger files, no compression marks" : "Smaller files, works everywhere"}>
            <Seg value={settings.format} onChange={(v) => set("format", v)} options={[["jpeg", "JPEG"], ["png", "PNG"]]} />
          </Row>
          {settings.format === "jpeg" && (
            <div className="px-4 py-3">
              <div className="flex items-baseline justify-between pb-1.5">
                <span className="text-[0.9375rem]">Quality</span>
                <span className="text-[0.8125rem] tabular-nums text-white/65">{Math.round(settings.quality * 100)}%</span>
              </div>
              <input aria-label="JPEG quality" type="range" min={0.6} max={1} step={0.02} value={settings.quality} onChange={(e) => set("quality", +e.target.value)} className="w-full accent-[var(--accent)]" />
            </div>
          )}
        </Group>

        <WhereGroup say={say} />

        <Group title="Storage" note={`Past ${settings.rollLimit} shots, the oldest ones already saved to your phone move to Recently deleted for 30 days. Hearted and unsaved shots stay. Removing Pixi removes its roll, so back up first.`}>
          <Row label="Your roll" sub={use ? `${use.count} ${use.count === 1 ? "shot" : "shots"} · ${mb(use.bytes)}` : "Measuring…"} />
          {!!use?.binBytes && <Row label="Recently deleted" sub={`${mb(use.binBytes)} · cleared after 30 days`} />}
          <Row label="How many to keep">
            <Seg value={String(settings.rollLimit)} onChange={(v) => set("rollLimit", +v)} options={[["200", "200"], ["500", "500"], ["2000", "2000"]]} />
          </Row>
          <button onClick={() => { tap(); setConfirm(true); }} className="w-full px-4 py-3 text-left text-[0.9375rem] text-[var(--hw-red)]">Empty the roll…</button>
        </Group>

        <Group title="Keep it safe" note={kept === false ? "This browser may clear Pixi's storage when space runs low. A backup is the only copy you control." : "Your roll is marked as persistent, so the system should not clear it. A backup is still the only copy you control."}>
          <Row label="Protected storage" sub={kept === null ? "Checking…" : kept ? "On" : "Not granted by this browser"} />
          {quota && quota.quota > 0 && <Row label="Space" sub={`${mb(quota.used)} used of ${mb(quota.quota)} available to Pixi`} />}
          <button onClick={backup} disabled={!!busy} className="w-full px-4 py-3 text-left text-[0.9375rem] text-[var(--accent)] disabled:opacity-50">{busy || "Back up the roll (zip)…"}</button>
          <button onClick={() => { tap(); restoreRef.current?.click(); }} disabled={!!busy} className="w-full px-4 py-3 text-left text-[0.9375rem] text-[var(--accent)] disabled:opacity-50">Restore from a backup…</button>
          <input ref={restoreRef} type="file" accept=".zip,application/zip" className="hidden" aria-label="Choose a Pixi backup" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} />
          {canSchedule() && <BackupReminder />}
        </Group>

        {vaultAvailable() && <VaultGroup roll={roll} say={say} onRestored={onRestored} />}

        <PermissionsGroup />

        <Group title="Language" note="Hindi and Marathi cover the main screens: tabs, modes and Settings headings. Longer explanations are still in English for now.">
          <Row label="Language">
            <Seg value={lang} onChange={(v) => setLang(v as typeof lang)} options={LANGS} />
          </Row>
        </Group>

        <ReportGroup say={say} />

        <Group title="About">
          <Row label="Pixi" sub={`${isNative() ? appLabel() : "Web app"}${version ? ` · ${version}` : ""}`} />
          <Row label="Free. On-device. No account." sub={isNative()
            ? `Every look is rendered on this phone. The ${appLabel()} has no server, no sign-in and no analytics, so your photos never leave the phone unless you share them.`
            : "Every look is rendered on this device. Photos stay in this browser unless you share them or turn on Cloud backup. The website keeps anonymous daily visit counts, never a photo."} />
          <a href="/privacy/" className="block px-4 py-3 text-[0.9375rem] text-[var(--accent)]">Privacy policy</a>
        </Group>

        {/* Things most people never need, kept out of their way. */}
        <div className="px-4">
          <button onClick={() => { tap(); setMore((v) => !v); }} aria-expanded={more} className="flex w-full items-center justify-between rounded-[18px] bg-white/[0.05] px-4 py-3.5 text-left">
            <span>
              <span className="block text-[0.9375rem] font-medium">More settings</span>
              <span className="block text-[0.75rem] text-white/60">Look builder, speed, booth strips, numbers, camera details</span>
            </span>
            <I n="chevR" className={`h-[18px] w-[18px] text-white/55 transition-transform ${more ? "rotate-90" : ""}`} />
          </button>
        </div>
        {more && (
          <div className="pixi-fade space-y-6">
        <Group title="Advanced" note="The look builder lets you stack film, grain, light leaks and colour layer by layer, and save the result as your own look.">
          <Row label="Look builder" sub="Adds Edit and New to Looks">
            <Toggle on={settings.advanced} onChange={(v) => set("advanced", v)} label="Look builder" />
          </Row>
        </Group>

        <Group title="Performance" note={`Measured on this phone. Targets: ${BUDGET.frameMs} ms a frame (60 fps), under ${BUDGET.feedbackMs} ms from the shutter to the photo on screen, under ${BUDGET.savedMs} ms to the full shot in your roll. Use the camera for a few seconds, then come back.`}>
          <Row label="Speed" sub={settings.perf === "smooth" ? "Lighter preview, 30 fps, smaller photos. Best for cheaper phones" : settings.perf === "quality" ? "Sharpest preview and full-size photos. Needs a fast phone" : "Pixi picks for this phone and adjusts as you shoot"}>
            <Seg value={settings.perf} onChange={(v) => { if (v === "auto") forgetLearned(); set("perf", v); }} options={[["auto", "Auto"], ["smooth", "Smooth"], ["quality", "Quality"]]} />
          </Row>
          <Row label="Frame meter" sub="Shows frame rate and shutter time over the viewfinder">
            <Toggle on={settings.meter} onChange={(v) => set("meter", v)} label="Frame meter" />
          </Row>
          <PerfRows />
        </Group>

        <Group title="Photobooth strips" note="A real booth prints two identical strips so you can keep one and give one away.">
          <Row label="Print a pair" sub="Export two copies side by side">
            <Toggle on={settings.stripPair} onChange={(v) => set("stripPair", v)} label="Print a pair" />
          </Row>
        </Group>

        {backCount === 1 && (
          <Group title="Lenses" note="This phone only lets apps use its main back camera, so Pixi can't switch lenses live. That is the phone, not a fault in Pixi. For the wide or telephoto lens, tap Wide / Tele on the viewfinder: it opens your phone's camera, and the photo comes back into Pixi with your look.">
            <Row label="Back camera" sub="Main lens only" />
          </Group>
        )}

        <MetaGroup roll={roll} say={say} />

        <CameraDiagGroup say={say} />

        <StudioSendPanel say={say} />
          </div>
        )}
      </div>

      {confirm && (
        <div role="dialog" aria-modal="true" aria-label="Empty the roll" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-6" onClick={() => setConfirm(false)}>
          <div className="w-full max-w-[300px] rounded-[22px] bg-[#2e2723] p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[1.0625rem] font-semibold">Empty the roll?</h3>
            <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-white/50">This removes every shot Pixi is holding on this phone. Anything already saved to your gallery stays there.</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => setConfirm(false)} className="flex-1 rounded-xl bg-white/[0.08] py-2.5 text-[0.9375rem] font-medium">Keep them</button>
              <button onClick={async () => { await rollClear(); setConfirm(false); setUse({ count: 0, bytes: 0, binBytes: 0 }); onCleared(); }} className="flex-1 rounded-xl bg-[var(--hw-red)] py-2.5 text-[0.9375rem] font-semibold">Empty</button>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 pt-6">
        <button onClick={() => setSettings({ ...DEFAULTS })} className="w-full rounded-xl bg-white/[0.06] py-3 text-[0.9375rem] font-medium text-white/70">Reset all settings</button>
      </div>
    </section>
  );
}
