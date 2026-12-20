export { ZipReadError, readZip, walk, type FileEntry } from "./read";

/* ---------- ZIP（無圧縮） ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++)
    n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
export class ZipTooBigError extends Error {}

export interface ZipEntry {
  name: string;
  blob: Blob;
  // 更新日時（ミリ秒）
  time: number;
}

export async function makeZip(list: ZipEntry[]): Promise<Blob> {
  const body: BlobPart[] = [],
    dir: Uint8Array<ArrayBuffer>[] = [];
  let at = 0,
    dirLen = 0;
  for (const { name, blob, time } of list) {
    const u = new Uint8Array(await blob.arrayBuffer()),
      n = new TextEncoder().encode(name),
      d = new Date(time);
    let c = ~0;
    for (let i = 0; i < u.length; i++)
      c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8);
    c = ~c >>> 0;
    const head = (sig: number, extra: boolean) => {
      const b = new Uint8Array(extra ? 46 : 30),
        v = new DataView(b.buffer),
        o = extra ? 2 : 0;
      v.setUint32(0, sig, true);
      if (extra) v.setUint16(4, 20, true);
      v.setUint16(4 + o, 20, true);
      v.setUint16(6 + o, 0x800, true);
      v.setUint16(
        10 + o,
        (d.getHours() << 11) |
          (d.getMinutes() << 5) |
          (d.getSeconds() >> 1),
        true,
      );
      v.setUint16(
        12 + o,
        (Math.max(0, d.getFullYear() - 1980) << 9) |
          ((d.getMonth() + 1) << 5) |
          d.getDate(),
        true,
      );
      v.setUint32(14 + o, c, true);
      v.setUint32(18 + o, u.length, true);
      v.setUint32(22 + o, u.length, true);
      v.setUint16(26 + o, n.length, true);
      if (extra) v.setUint32(42, at, true);
      return b;
    };
    dir.push(head(0x02014b50, true), n);
    dirLen += 46 + n.length;
    body.push(head(0x04034b50, false), n, blob);
    at += 30 + n.length + u.length;
    if (at > 4e9)
      throw new ZipTooBigError();
  }
  const e = new Uint8Array(22),
    v = new DataView(e.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, list.length, true);
  v.setUint16(10, list.length, true);
  v.setUint32(12, dirLen, true);
  v.setUint32(16, at, true);
  return new Blob([...body, ...dir, e], { type: "application/zip" });
}
