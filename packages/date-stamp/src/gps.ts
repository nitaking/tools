import { StampError } from "./errors";
import type { Bytes } from "./image";

// 撮影場所の座標を消した写真を返す。EXIF の GPS の項目と、XMP の中の GPS の項目が対象。
// 長さを変えずに書き換えるので、画素やほかのメタ情報には触れない
const str = (u: Uint8Array, a: number, n: number) =>
  String.fromCharCode(...u.subarray(a, a + n));

// u は TIFF 形式の EXIF 本体
function clearExif(u: Uint8Array) {
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength),
    le = v.getUint16(0) === 0x4949;
  const size: Record<number, number> = { 3: 2, 4: 4, 5: 8, 8: 2, 9: 4, 10: 8 };
  const at = v.getUint32(4, le),
    n = v.getUint16(at, le);
  for (let i = 0; i < n; i++) {
    const e = at + 2 + i * 12;
    if (v.getUint16(e, le) !== 0x8825) continue;
    const gps = v.getUint32(e + 8, le),
      m = v.getUint16(gps, le);
    for (let j = 0; j < m; j++) {
      const f = gps + 2 + j * 12,
        len = (size[v.getUint16(f + 2, le)] ?? 1) * v.getUint32(f + 4, le);
      if (len > 4) {
        const p = v.getUint32(f + 8, le);
        u.fill(0, p, p + len);
      }
    }
    u.fill(0, gps, gps + 2 + m * 12);
    // 項目そのものを外し、後ろの項目と次の IFD への位置を前へ詰める
    const end = at + 2 + n * 12 + 4;
    u.copyWithin(e, e + 12, end);
    u.fill(0, end - 12, end);
    v.setUint16(at, n - 1, le);
    return;
  }
}

// GPS の属性と要素を、同じ長さの空白に置き換える。1文字を1バイトとして扱うので位置はずれない
function clearXmp(u: Uint8Array) {
  const s = new TextDecoder("latin1").decode(u);
  for (const m of s.matchAll(
    /\s[\w-]+:gps[\w-]*\s*=\s*("[^"]*"|'[^']*')|<([\w-]+:gps[\w-]*)(?:\s[^>]*)?(?:\/>|>[\s\S]*?<\/\2\s*>)/gi,
  ))
    u.fill(0x20, m.index, m.index + m[0].length);
}

function crc32(u: Uint8Array) {
  let c = ~0;
  for (const b of u) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return ~c >>> 0;
}

function clearJpeg(u: Bytes): Bytes[] {
  const out: Bytes[] = [];
  let from = 0;
  for (let p = 2; p + 4 <= u.length && u[p] === 0xff;) {
    const m = u[p + 1];
    if (m === 0xff) {
      p++;
      continue;
    }
    if (m === 0xda) break;
    const end =
      m === 1 || (m >= 0xd0 && m <= 0xd7)
        ? p + 2
        : p + 2 + ((u[p + 2] << 8) | u[p + 3]);
    if (m === 0xe1) {
      const id = str(u, p + 4, 34);
      if (id.startsWith("Exif\0\0")) clearExif(u.subarray(p + 10, end));
      else if (id.startsWith("http://ns.adobe.com/xap/"))
        clearXmp(u.subarray(p + 4, end));
      else if (id.startsWith("http://ns.adobe.com/xmp/extension/")) {
        // 分割された XMP は区切りをまたぐ項目を見落とすので、まるごと外す
        out.push(u.subarray(from, p));
        from = end;
      }
    }
    p = end;
  }
  return [...out, u.subarray(from)];
}

function clearPng(u: Bytes): Bytes[] {
  const v = new DataView(u.buffer),
    out: Bytes[] = [u.subarray(0, 8)];
  for (let p = 8; p + 12 <= u.length;) {
    const n = v.getUint32(p),
      end = p + 12 + n,
      t = str(u, p + 4, 4),
      d = u.subarray(p + 8, p + 8 + n),
      key = /^[ite]|^z/.test(t) ? str(d, 0, Math.min(n, 80)) : "";
    // 圧縮された XMP と、16進の文字で入った EXIF は、中を書き換えられないので外す
    const xmp = t === "iTXt" && key.startsWith("XML:com.adobe.xmp\0"),
      raw = /^(tEXt|zTXt|iTXt)$/.test(t) && key.startsWith("Raw profile type"),
      drop = raw || (xmp && d[18] === 1);
    if (t === "eXIf") clearExif(d);
    else if (xmp && !drop) clearXmp(d);
    if (t === "eXIf" || xmp) v.setUint32(p + 8 + n, crc32(u.subarray(p + 4, p + 8 + n)));
    if (!drop) out.push(u.subarray(p, end));
    p = end;
  }
  return out;
}

function clearWebp(u: Bytes): Bytes[] {
  const v = new DataView(u.buffer);
  for (let p = 12; p + 8 <= u.length;) {
    const n = v.getUint32(p + 4, true),
      t = str(u, p, 4),
      d = u.subarray(p + 8, p + 8 + n);
    if (t === "EXIF") clearExif(str(d, 0, 4) === "Exif" ? d.subarray(6) : d);
    else if (t === "XMP ") clearXmp(d);
    p += 8 + n + (n & 1);
  }
  return [u];
}

export async function stripGps(file: Blob): Promise<Blob> {
  const u = new Uint8Array(await file.arrayBuffer());
  try {
    const parts =
      u[0] === 0xff && u[1] === 0xd8
        ? clearJpeg(u)
        : u[0] === 0x89
          ? clearPng(u)
          : str(u, 0, 4) === "RIFF"
            ? clearWebp(u)
            : [u];
    return new Blob(parts, { type: file.type });
  } catch {
    // 消せたと言い切れないまま保存しない
    throw new StampError("cantExport");
  }
}
