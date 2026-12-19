import { StampError, type NoteCode } from "./errors";

// Blob に渡せるよう、ArrayBuffer を土台にしたバイト列に限る
export type Bytes = Uint8Array<ArrayBuffer>;

export interface Exif {
  orient?: number;
  camera?: string;
  date?: string;
  gps?: boolean;
}

// 開いた写真。画素はまだ読まず、メタ情報と、保存の時に元へ戻す手順を持つ
export interface OpenedImage {
  mime: "image/jpeg" | "image/png" | "image/webp";
  // 書き出す時の画質（0〜1）。PNG には無い
  quality?: number;
  // 元の JPEG の画質の推定（0〜1）
  est?: number;
  notes: NoteCode[];
  icc: boolean;
  // 幅と高さ。読めなければ空
  size: number[];
  exif: Exif;
  // メタ情報を外したデータ
  clean: Bytes[];
  // 書き出した画像 n に、元のメタ情報を戻す
  rebuild(n: Bytes, w: number, h: number): Bytes[];
}

interface Seg {
  m: number;
  a: number;
  b: number;
  id: string;
}
interface PngChunk {
  t: string;
  a: number;
  b: number;
}
interface RiffChunk extends PngChunk {
  d: Bytes;
}

/* ---------- 画像ファイルの読み書き（画素とメタ情報を分けて扱う） ---------- */
const ascii = (u: Uint8Array, a: number, n: number) => String.fromCharCode(...u.subarray(a, a + n));
const be32 = (u: Uint8Array, p: number) =>
  ((u[p] << 24) | (u[p + 1] << 16) | (u[p + 2] << 8) | u[p + 3]) >>> 0;
const le32 = (u: Uint8Array, p: number) =>
  (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0;

// TIFF形式のEXIF本体から、表示と向きの判定に使う項目だけを読む
function readExif(u: Bytes): Exif {
  const out: Exif = {};
  try {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength),
      le = v.getUint16(0) === 0x4949;
    const size: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 7: 1 };
    const ifd = (at: number) => {
      const r: Record<number, string | number> = {};
      for (let i = 0, n = v.getUint16(at, le); i < n; i++) {
        const e = at + 2 + i * 12,
          tag = v.getUint16(e, le),
          type = v.getUint16(e + 2, le),
          cnt = v.getUint32(e + 4, le);
        const p =
          (size[type] || 8) * cnt > 4 ? v.getUint32(e + 8, le) : e + 8;
        if (type === 2 && p + cnt <= u.length)
          r[tag] = ascii(u, p, Math.min(cnt, 200))
            .replace(/\0.*$/s, "")
            .trim();
        else if (type === 3) r[tag] = v.getUint16(p, le);
        else if (type === 4) r[tag] = v.getUint32(p, le);
      }
      return r;
    };
    const a = ifd(v.getUint32(4, le));
    out.orient = a[0x112] as number | undefined;
    out.camera = [a[0x10f], a[0x110]].filter(Boolean).join(" ");
    out.date = a[0x132] as string | undefined;
    out.gps = !!a[0x8825];
    if (a[0x8769]) {
      const b = ifd(a[0x8769] as number);
      out.date = (b[0x9003] || b[0x9004] || out.date) as string | undefined;
    }
  } catch {
    /* 壊れたEXIFは読めた所まで使う */
  }
  return out;
}

function parseJpeg(u: Bytes) {
  const segs: Seg[] = [];
  let p = 2;
  while (p < u.length) {
    if (u[p] !== 0xff) throw new StampError("jpegBroken");
    while (u[p + 1] === 0xff) p++;
    const m = u[p + 1];
    if (m === 0xda) break;
    const end =
      m === 1 || (m >= 0xd0 && m <= 0xd7)
        ? p + 2
        : p + 2 + ((u[p + 2] << 8) | u[p + 3]);
    segs.push({
      m,
      a: p,
      b: end,
      id: ascii(u, p + 4, Math.max(0, Math.min(end - p - 4, 12))),
    });
    p = end;
  }
  return { segs, scan: p };
}
const isMeta = (s: Seg) => (s.m >= 0xe0 && s.m <= 0xef) || s.m === 0xfe;
const isIcc = (s: Seg) => s.m === 0xe2 && s.id.startsWith("ICC_PROFILE");
const isMpf = (s: Seg) => s.m === 0xe2 && s.id.startsWith("MPF\0");
const isAdobe = (s: Seg) => s.m === 0xee && s.id.startsWith("Adobe");

// 元のJPEGの量子化テーブルから画質（0〜1）を推定する。読めなければundefined
function jpegQuality(u: Bytes, segs: Seg[]): number | undefined {
  for (const s of segs)
    if (s.m === 0xdb)
      for (let p = s.a + 4; p < s.b;) {
        const wide = u[p] >> 4,
          id = u[p] & 15;
        p++;
        let sum = 0;
        for (let i = 0; i < 64; i++) {
          sum += wide ? (u[p] << 8) | u[p + 1] : u[p];
          p += wide ? 2 : 1;
        }
        if (!id) {
          const r = sum / 3688;
          return Math.min(1, (r <= 1 ? 100 - 50 * r : 50 / r) / 100);
        }
      }
}

function openJpeg(u: Bytes): OpenedImage {
  const { segs, scan } = parseJpeg(u),
    sof = segs.find(
      (s) =>
        s.m >= 0xc0 && s.m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(s.m),
    );
  const rgb = !sof || u[sof.a + 9] === 3,
    est = jpegQuality(u, segs);
  const keep = segs.filter(
    (s) => isMeta(s) && !isMpf(s) && !isAdobe(s) && (rgb || !isIcc(s)),
  );
  const ex = segs.find(
      (s) => s.m === 0xe1 && s.id.startsWith("Exif\0\0"),
    ),
    notes: NoteCode[] = [];
  if (segs.some(isMpf))
    notes.push("noteAux");
  if (!rgb) notes.push("noteRgb");
  // 再圧縮で荒くならないよう、元の画質が低くても0.92以上で書き出す
  return {
    mime: "image/jpeg",
    quality: Math.max(0.92, est ?? 0.95),
    est,
    notes,
    icc: rgb && segs.some(isIcc),
    size: sof
      ? [
          (u[sof.a + 7] << 8) | u[sof.a + 8],
          (u[sof.a + 5] << 8) | u[sof.a + 6],
        ]
      : [],
    exif: ex ? readExif(u.subarray(ex.a + 10, ex.b)) : {},
    // 向きと色の変換をブラウザにさせないため、メタ情報を外してから読み込む
    clean: [
      u.subarray(0, 2),
      ...segs
        .filter((s) => !isMeta(s) || isAdobe(s) || (!rgb && isIcc(s)))
        .map((s) => u.subarray(s.a, s.b)),
      u.subarray(scan),
    ],
    rebuild(n: Bytes) {
      const q = parseJpeg(n);
      return [
        n.subarray(0, 2),
        ...keep.map((s) => u.subarray(s.a, s.b)),
        ...q.segs
          .filter((s) => !isMeta(s))
          .map((s) => n.subarray(s.a, s.b)),
        n.subarray(q.scan),
      ];
    },
  };
}

// チャンクは「長さ4・種類4・データ・CRC4」の並び
function pngChunks(u: Bytes) {
  const r: PngChunk[] = [];
  for (let p = 8; p + 12 <= u.length;) {
    const b = p + 12 + be32(u, p);
    r.push({ t: ascii(u, p + 4, 4), a: p, b });
    p = b;
  }
  return r;
}
function openPng(u: Bytes): OpenedImage {
  const cs = pngChunks(u),
    cut = (c: { a: number; b: number }) => u.subarray(c.a, c.b),
    gray = [0, 4].includes(u[25]),
    notes: NoteCode[] = [];
  const color = ["iCCP", "sRGB", "gAMA", "cHRM", "cICP"],
    drop = [
      "IHDR",
      "PLTE",
      "IDAT",
      "IEND",
      "tRNS",
      "bKGD",
      "hIST",
      "sBIT",
      "sPLT",
      "acTL",
      "fcTL",
      "fdAT",
    ];
  const useColor = !(gray && cs.some((c) => c.t === "iCCP"));
  const keep = cs.filter(
    (c) => !drop.includes(c.t) && (useColor || !color.includes(c.t)),
  );
  if (u[24] === 16)
    notes.push("note16");
  if (cs.some((c) => c.t === "acTL"))
    notes.push("noteAnim");
  const ex = cs.find((c) => c.t === "eXIf");
  return {
    mime: "image/png",
    notes,
    icc: useColor && cs.some((c) => c.t === "iCCP"),
    size: [be32(u, 16), be32(u, 20)],
    exif: ex ? readExif(u.subarray(ex.a + 8, ex.b - 4)) : {},
    clean: [
      u.subarray(0, 8),
      ...cs
        .filter(
          (c) =>
            !(useColor && color.includes(c.t)) &&
            !["eXIf", "acTL", "fcTL", "fdAT"].includes(c.t),
        )
        .map(cut),
    ],
    rebuild(n: Bytes) {
      const nc = pngChunks(n)
        .filter((c) => ["IHDR", "IDAT", "IEND"].includes(c.t))
        .map((c) => n.subarray(c.a, c.b));
      return [n.subarray(0, 8), nc[0], ...keep.map(cut), ...nc.slice(1)];
    },
  };
}

// チャンクは「種類4・長さ4・データ」の並び。データが奇数長なら1バイトの詰め物が付く
function riffChunks(u: Bytes) {
  const r: RiffChunk[] = [];
  for (let p = 12; p + 8 <= u.length;) {
    const n = le32(u, p + 4),
      b = Math.min(u.length, p + 8 + n + (n & 1));
    r.push({
      t: ascii(u, p, 4),
      a: p,
      b,
      d: u.subarray(p + 8, p + 8 + n),
    });
    p = b;
  }
  return r;
}
// 先頭に 'RIFF'・全体の長さ・'WEBP' の12バイトを付ける
function riff(parts: Bytes[]): Bytes[] {
  const n = parts.reduce((s, x) => s + x.length, 4),
    h = new Uint8Array(12);
  h.set([
    82,
    73,
    70,
    70,
    n & 255,
    (n >> 8) & 255,
    (n >> 16) & 255,
    n >>> 24,
    87,
    69,
    66,
    80,
  ]);
  return [h, ...parts];
}
function openWebp(u: Bytes): OpenedImage {
  const cs = riffChunks(u),
    get = (t: string) => cs.find((c) => c.t === t),
    cut = (c: { a: number; b: number }) => u.subarray(c.a, c.b);
  if (get("ANIM")) throw new StampError("animWebp");
  const ex = get("EXIF"),
    ic = get("ICCP"),
    xm = get("XMP ");
  const strip = (c: RiffChunk) => {
    const x = cut(c).slice();
    if (c.t === "VP8X") x[8] &= 0x10;
    return x;
  };
  const vx = get("VP8X"),
    vl = get("VP8L"),
    v8 = get("VP8 "),
    l24 = (d: Uint8Array, p: number) => d[p] | (d[p + 1] << 8) | (d[p + 2] << 16),
    lb = vl && le32(vl.d, 1);
  return {
    mime: "image/webp",
    quality: get("VP8L") ? 1 : 0.95,
    notes: [],
    icc: !!ic,
    size: vx
      ? [l24(vx.d, 4) + 1, l24(vx.d, 7) + 1]
      : vl
        ? [(lb! & 0x3fff) + 1, ((lb! >>> 14) & 0x3fff) + 1]
        : v8
          ? [l24(v8.d, 6) & 0x3fff, l24(v8.d, 8) & 0x3fff]
          : [],
    exif: ex
      ? readExif(ascii(ex.d, 0, 4) === "Exif" ? ex.d.subarray(6) : ex.d)
      : {},
    clean: riff(
      cs
        .filter((c) => !["EXIF", "ICCP", "XMP "].includes(c.t))
        .map(strip),
    ),
    rebuild(n: Bytes, w: number, h: number) {
      const nc = riffChunks(n),
        body = nc.filter((c) => ["ALPH", "VP8 ", "VP8L"].includes(c.t));
      if (!ex && !ic && !xm) return [n];
      const lossless = body.find((c) => c.t === "VP8L"),
        alpha =
          body.some((c) => c.t === "ALPH") ||
          (lossless && lossless.d[4] & 0x10);
      const x = new Uint8Array(18);
      x.set([
        86,
        80,
        56,
        88,
        10,
        0,
        0,
        0,
        (ic ? 32 : 0) | (alpha ? 16 : 0) | (ex ? 8 : 0) | (xm ? 4 : 0),
      ]);
      [w - 1, h - 1].forEach((v, i) =>
        x.set([v & 255, (v >> 8) & 255, (v >> 16) & 255], 12 + i * 3),
      );
      return riff([
        x,
        ...(ic ? [cut(ic)] : []),
        ...body.map((c) => n.subarray(c.a, c.b)),
        ...(ex ? [cut(ex)] : []),
        ...(xm ? [cut(xm)] : []),
      ]);
    },
  };
}

export async function openImage(file: Blob): Promise<OpenedImage> {
  const u = new Uint8Array(await file.arrayBuffer());
  if (u[0] === 0xff && u[1] === 0xd8) return openJpeg(u);
  if (be32(u, 0) === 0x89504e47) return openPng(u);
  if (ascii(u, 0, 4) === "RIFF" && ascii(u, 8, 4) === "WEBP")
    return openWebp(u);
  if (ascii(u, 4, 4) === "ftyp")
    throw new StampError("heic");
  throw new StampError("notImage");
}

// 記録された画素の並び → 見た目の向き、への変換行列
export const orientation = (o: number, w: number, h: number) =>
  new DOMMatrix(
    ({
      2: [-1, 0, 0, 1, w, 0],
      3: [-1, 0, 0, -1, w, h],
      4: [1, 0, 0, -1, 0, h],
      5: [0, 1, 1, 0, 0, 0],
      6: [0, 1, -1, 0, h, 0],
      7: [0, -1, -1, 0, h, w],
      8: [0, -1, 1, 0, 0, w],
    } as Record<number, number[]>)[o] || [1, 0, 0, 1, 0, 0],
  );

// 見た目の向きの w×h の写真を、右へ90度ずつ turn 回まわす変換行列
export const rotation = (turn: number, w: number, h: number) =>
  orientation([1, 6, 3, 8][turn], w, h);

// メタ情報を外したデータを読めない時は、元のファイルをそのまま読む（色はブラウザの変換を通ることがある）。
// ブラウザが向きを適用していたら、記録された画素の並びに戻す
export async function decode(
  file: Blob,
  im: OpenedImage,
): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(new Blob(im.clean, { type: im.mime }));
  } catch {}
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { colorSpaceConversion: "none" });
  } catch {
    throw new StampError("cantLoad");
  }
  const o = im.exif.orient ?? 0,
    t = o >= 5 && o <= 8,
    [sw, sh] = im.size;
  if (
    !(o >= 2 && o <= 8) ||
    (t && sw !== sh && bmp.width === sw && bmp.height === sh)
  )
    return bmp;
  const w = t ? bmp.height : bmp.width,
    h = t ? bmp.width : bmp.height,
    c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw new StampError("tooBig");
  g.setTransform(orientation(o, w, h).inverse());
  g.drawImage(bmp, 0, 0);
  bmp.close();
  const r = await createImageBitmap(c);
  c.width = c.height = 0;
  return r;
}
