import { inflateSync } from "fflate";

/**
 * Reads a zip straight from the file: the index at the end first, then each entry only when asked.
 * A backup of thousands of photos never has to sit in memory. Zips over 4 GB are not supported.
 */
export interface ZipEntry {
  /** Unpacked size in bytes. */
  size: number;
  blob: (type: string) => Promise<Blob | null>;
}

const view = async (file: Blob, from: number, length: number) => new DataView(await file.slice(from, from + length).arrayBuffer());

function entry(file: Blob, method: number, packed: number, size: number, header: number): ZipEntry {
  return {
    size,
    async blob(type) {
      const h = await view(file, header, 30);
      if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) return null;
      const from = header + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const body = file.slice(from, from + packed, type);
      if (method === 0) return body;
      if (method !== 8) return null;
      try {
        // The declared size caps the output, so a crafted entry cannot unpack into something huge.
        const out = inflateSync(new Uint8Array(await body.arrayBuffer()), { out: new Uint8Array(size) });
        return new Blob([out as BlobPart], { type });
      } catch { return null; }
    },
  };
}

/** The entries by name, or null when the file is not a readable zip. */
export async function readZip(file: Blob): Promise<Map<string, ZipEntry> | null> {
  try {
    const tailAt = Math.max(0, file.size - 65_557);
    const tail = await view(file, tailAt, file.size - tailAt);
    let end = tail.byteLength - 22;
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) return null;
    const count = tail.getUint16(end + 10, true);
    const length = tail.getUint32(end + 12, true);
    const start = tail.getUint32(end + 16, true);
    const dir = await view(file, start, length);
    const names = new TextDecoder();
    const out = new Map<string, ZipEntry>();
    for (let i = 0, at = 0; i < count; i++) {
      if (dir.getUint32(at, true) !== 0x02014b50) return null;
      const n = dir.getUint16(at + 28, true);
      const name = names.decode(new Uint8Array(dir.buffer, at + 46, n));
      out.set(name, entry(file, dir.getUint16(at + 10, true), dir.getUint32(at + 20, true), dir.getUint32(at + 24, true), dir.getUint32(at + 42, true)));
      at += 46 + n + dir.getUint16(at + 30, true) + dir.getUint16(at + 32, true);
    }
    return out;
  } catch { return null; }
}
