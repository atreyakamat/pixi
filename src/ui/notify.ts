import { Capacitor } from "@capacitor/core";

/**
 * Local notifications only: the phone schedules and shows them itself, so nothing leaves it and there is
 * no server. Pixi uses three:
 * - a full film roll is "back from the lab" an hour after its last frame;
 * - a long save or clip finished while Pixi was in the background;
 * - an optional monthly reminder to back up the roll (off unless turned on in Settings).
 * The web version can show the second one while its tab is open; scheduling needs the Android app.
 */

const native = () => typeof window !== "undefined" && Capacitor.isNativePlatform();
const plugin = () => import("@capacitor/local-notifications").then((m) => m.LocalNotifications);

const ID_LAB = 101, ID_BACKUP = 102;
let nextId = 1000;

/** Whether this phone or browser can show notifications at all. */
export function canNotify(): boolean {
  if (typeof window === "undefined") return false;
  return native() || "Notification" in window;
}

/** Can Pixi schedule one for later, with the app closed? Android only. */
export const canSchedule = () => native();

export async function notifyGranted(): Promise<boolean> {
  try {
    if (native()) return (await (await plugin()).checkPermissions()).display === "granted";
    return "Notification" in window && Notification.permission === "granted";
  } catch { return false; }
}

/** Asks for permission once. Resolves true when notifications may be shown. */
export async function askNotify(): Promise<boolean> {
  try {
    if (native()) return (await (await plugin()).requestPermissions()).display === "granted";
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") return true;
    return (await Notification.requestPermission()) === "granted";
  } catch { return false; }
}

/** Shows a notification now, but only if Pixi isn't on screen: on screen, the toast already says it. */
export async function notifyIfAway(title: string, body: string) {
  if (typeof document === "undefined" || !document.hidden) return;
  if (!(await notifyGranted())) return;
  try {
    if (native()) await (await plugin()).schedule({ notifications: [{ id: nextId++, title, body }] });
    else new Notification(title, { body, icon: "/icon.svg" });
  } catch { /* a notification is a courtesy; failing to show one must not break the save */ }
}

/** A full roll comes back from the lab an hour later, the way a real one would. */
export async function scheduleLabReturn() {
  if (!canSchedule() || !(await notifyGranted())) return;
  try {
    const p = await plugin();
    await p.cancel({ notifications: [{ id: ID_LAB }] }).catch(() => {});
    await p.schedule({ notifications: [{ id: ID_LAB, title: "Your roll is back from the lab", body: "24 shots are ready. Open Pixi to develop them.", schedule: { at: new Date(Date.now() + 60 * 60 * 1000), allowWhileIdle: true } }] });
  } catch { /* ignore */ }
}
export async function cancelLabReturn() {
  if (!canSchedule()) return;
  try { await (await plugin()).cancel({ notifications: [{ id: ID_LAB }] }); } catch { /* ignore */ }
}

const BACKUP_KEY = "pixi:backup-reminder:v1";
export const backupReminderOn = () => { try { return localStorage.getItem(BACKUP_KEY) === "1"; } catch { return false; } };

/** Turns the monthly backup reminder on or off. Resolves to what is now set, which stays off if permission was refused. */
export async function setBackupReminder(on: boolean): Promise<boolean> {
  if (!canSchedule()) return false;
  try {
    const p = await plugin();
    await p.cancel({ notifications: [{ id: ID_BACKUP }] }).catch(() => {});
    if (on && (await askNotify())) {
      // The first of every month, late morning.
      await p.schedule({ notifications: [{ id: ID_BACKUP, title: "Time to back up your roll", body: "Export your Pixi roll as a zip so a lost phone never means lost photos.", schedule: { on: { day: 1, hour: 11, minute: 0 }, allowWhileIdle: true } }] });
      localStorage.setItem(BACKUP_KEY, "1");
      return true;
    }
    localStorage.removeItem(BACKUP_KEY);
    return false;
  } catch { return false; }
}
