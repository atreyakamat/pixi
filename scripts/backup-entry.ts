import { backupRoll, restoreRoll } from "../src/ui/backup";
import { markExported, rollAdd, rollAll, rollClear, rollLike, trashAll } from "../src/ui/rollStore";
import { sampleScene } from "../src/ui/sampleScene";
(async () => {
  const w = window as unknown as { __done?: unknown; __err?: string };
  try {
    if ((window as unknown as { __blocked?: boolean }).__blocked) {
      // Storage that will not open must say so, not pass for an empty roll or make an empty backup.
      const refused = (p: Promise<unknown>) => p.then(() => "", (e: Error) => e.message);
      w.__done = { roll: await refused(rollAll()), backup: await refused(backupRoll()) };
      return;
    }
    await rollClear();
    const blob: Blob = await new Promise((r) => sampleScene(600, 800).toBlob((b) => r(b!), "image/jpeg", 0.9));
    for (let i = 0; i < 3; i++) await rollAdd({ id: `t${i}`, kind: "photo", ext: "jpg", blob, orig: blob, roll: "r1", created: 1000 + i, camera: "Test" }, { autoSave: false, limit: 500 });
    const zip = await backupRoll();
    await rollClear();
    const empty = (await rollAll()).length;
    const r = await restoreRoll(zip);
    const back = await rollAll();
    // A zip with a renamed non-image must be refused, and junk must not parse.
    const junk = await restoreRoll(new Blob([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])]));
    // The limit never destroys a shot: unsaved ones stay, saved ones only move to Recently deleted.
    await rollAdd({ id: "u", kind: "photo", ext: "jpg", blob, created: 2000 }, { autoSave: false, limit: 1 });
    const unsavedKept = (await rollAll()).length === 4;
    await markExported("t0");
    await markExported("t1");
    await rollLike("t0", true);
    const added = await rollAdd({ id: "v", kind: "photo", ext: "jpg", blob, created: 2001 }, { autoSave: false, limit: 1 });
    const trimmedOnlySaved = added.trimmed.join() === "t1" && (await trashAll()).some((t) => t.id === "t1");
    w.__done = { unsavedKept, trimmedOnlySaved, origBack: !!back[0].orig && back[0].roll === "r1", zipBytes: zip.size, empty, restored: r, count: back.length, sameBytes: back[0].blob.size === blob.size, hasThumb: !!back[0].thumb, junkRefused: !!junk.reason };
  } catch (e) { w.__err = String(e); }
})();
