// Reads the files out of an EPUB, which is a zip. Small enough not to need a package.
const u16 = (v: DataView, at: number) => v.getUint16(at, true), u32 = (v: DataView, at: number) => v.getUint32(at, true);
/** How much a book may grow as it is unpacked. Real ones hold pictures, which hardly grow, and text, which is small. */
const MOST = 200e6;

/** `room` counts what comes out, since a file can lie about its size. */
async function inflate(data: Uint8Array<ArrayBuffer>, room: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const from = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts: Uint8Array<ArrayBuffer>[] = []; let size = 0;
  for (;;) { const { done, value } = await from.read(); if (done) break; size += value.length; try { room(value.length); } catch (e) { void from.cancel().catch(() => {}); throw e; } parts.push(value); }
  const out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}

export interface Zip { names: string[]; bytes(name: string): Promise<Uint8Array<ArrayBuffer> | null>; text(name: string): Promise<string | null> }

export function openZip(buffer: ArrayBuffer, most = MOST): Zip {
  const v = new DataView(buffer), size = buffer.byteLength; let left = size + most;
  const room = (n: number) => { left -= n; if (left < 0) throw new Error('too big'); };
  // the list of files is at the end, behind a comment of up to 64 KB
  let end = size - 22;
  while (end >= 0 && end > size - 65558 && u32(v, end) !== 0x06054b50) end--;
  if (end < 0 || u32(v, end) !== 0x06054b50) throw new Error('not a zip');
  const files = new Map<string, { at: number; packed: number; how: number }>();
  let at = u32(v, end + 16);
  for (let i = 0, n = u16(v, end + 10); i < n; i++) {
    if (at + 46 > size || u32(v, at) !== 0x02014b50) throw new Error('damaged zip');
    const long = u16(v, at + 28), name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, long));
    files.set(name, { at: u32(v, at + 42), packed: u32(v, at + 20), how: u16(v, at + 10) });
    at += 46 + long + u16(v, at + 30) + u16(v, at + 32);
  }
  const bytes = async (name: string) => {
    const f = files.get(name); if (!f) return null;
    const from = f.at + 30 + u16(v, f.at + 26) + u16(v, f.at + 28), data = new Uint8Array(buffer, from, f.packed);
    if (f.how === 0) return data.slice();
    if (f.how === 8) return inflate(data, room);
    throw new Error('unknown packing');
  };
  return { names: [...files.keys()], bytes, text: async (name) => { const b = await bytes(name); return b && new TextDecoder().decode(b); } };
}
