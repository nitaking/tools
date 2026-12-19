// @ts-nocheck -- moved as-is from the inline script; types are added as code moves into packages/
import { messages } from "./messages";

// 画面の言語は <html lang> で決まる（ビルドで言語ごとの HTML を作る）
const LANG = document.documentElement.lang === "en" ? "en" : "ja";
const MSG = messages[LANG];

/* ---------- 画像ファイルの読み書き（画素とメタ情報を分けて扱う） ---------- */
const ascii = (u, a, n) => String.fromCharCode(...u.subarray(a, a + n));
const be32 = (u, p) =>
  ((u[p] << 24) | (u[p + 1] << 16) | (u[p + 2] << 8) | u[p + 3]) >>> 0;
const le32 = (u, p) =>
  (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0;

// TIFF形式のEXIF本体から、表示と向きの判定に使う項目だけを読む
function readExif(u) {
  const out = {};
  try {
    const v = new DataView(u.buffer, u.byteOffset, u.byteLength),
      le = v.getUint16(0) === 0x4949;
    const size = { 1: 1, 2: 1, 3: 2, 4: 4, 7: 1 };
    const ifd = (at) => {
      const r = {};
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
    out.orient = a[0x112];
    out.camera = [a[0x10f], a[0x110]].filter(Boolean).join(" ");
    out.date = a[0x132];
    out.gps = !!a[0x8825];
    if (a[0x8769]) {
      const b = ifd(a[0x8769]);
      out.date = b[0x9003] || b[0x9004] || out.date;
    }
  } catch {
    /* 壊れたEXIFは読めた所まで使う */
  }
  return out;
}

function parseJpeg(u) {
  const segs = [];
  let p = 2;
  while (p < u.length) {
    if (u[p] !== 0xff) throw Error(MSG.jpegBroken);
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
const isMeta = (s) => (s.m >= 0xe0 && s.m <= 0xef) || s.m === 0xfe;
const isIcc = (s) => s.m === 0xe2 && s.id.startsWith("ICC_PROFILE");
const isMpf = (s) => s.m === 0xe2 && s.id.startsWith("MPF\0");
const isAdobe = (s) => s.m === 0xee && s.id.startsWith("Adobe");

// 元のJPEGの量子化テーブルから画質（0〜1）を推定する。読めなければundefined
function jpegQuality(u, segs) {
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

function openJpeg(u) {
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
    notes = [];
  if (segs.some(isMpf))
    notes.push(MSG.noteAux);
  if (!rgb) notes.push(MSG.noteRgb);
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
    rebuild(n) {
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
function pngChunks(u) {
  const r = [];
  for (let p = 8; p + 12 <= u.length;) {
    const b = p + 12 + be32(u, p);
    r.push({ t: ascii(u, p + 4, 4), a: p, b });
    p = b;
  }
  return r;
}
function openPng(u) {
  const cs = pngChunks(u),
    cut = (c) => u.subarray(c.a, c.b),
    gray = [0, 4].includes(u[25]),
    notes = [];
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
    notes.push(MSG.note16);
  if (cs.some((c) => c.t === "acTL"))
    notes.push(MSG.noteAnim);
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
    rebuild(n) {
      const nc = pngChunks(n)
        .filter((c) => ["IHDR", "IDAT", "IEND"].includes(c.t))
        .map((c) => n.subarray(c.a, c.b));
      return [n.subarray(0, 8), nc[0], ...keep.map(cut), ...nc.slice(1)];
    },
  };
}

// チャンクは「種類4・長さ4・データ」の並び。データが奇数長なら1バイトの詰め物が付く
function riffChunks(u) {
  const r = [];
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
function riff(parts) {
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
function openWebp(u) {
  const cs = riffChunks(u),
    get = (t) => cs.find((c) => c.t === t),
    cut = (c) => u.subarray(c.a, c.b);
  if (get("ANIM")) throw Error(MSG.animWebp);
  const ex = get("EXIF"),
    ic = get("ICCP"),
    xm = get("XMP ");
  const strip = (c) => {
    const x = cut(c).slice();
    if (c.t === "VP8X") x[8] &= 0x10;
    return x;
  };
  const vx = get("VP8X"),
    vl = get("VP8L"),
    v8 = get("VP8 "),
    l24 = (d, p) => d[p] | (d[p + 1] << 8) | (d[p + 2] << 16),
    lb = vl && le32(vl.d, 1);
  return {
    mime: "image/webp",
    quality: get("VP8L") ? 1 : 0.95,
    notes: [],
    icc: !!ic,
    size: vx
      ? [l24(vx.d, 4) + 1, l24(vx.d, 7) + 1]
      : vl
        ? [(lb & 0x3fff) + 1, ((lb >>> 14) & 0x3fff) + 1]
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
    rebuild(n, w, h) {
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

async function openImage(file) {
  const u = new Uint8Array(await file.arrayBuffer());
  if (u[0] === 0xff && u[1] === 0xd8) return openJpeg(u);
  if (be32(u, 0) === 0x89504e47) return openPng(u);
  if (ascii(u, 0, 4) === "RIFF" && ascii(u, 8, 4) === "WEBP")
    return openWebp(u);
  if (ascii(u, 4, 4) === "ftyp")
    throw Error(
      MSG.heic,
    );
  throw Error(MSG.notImage);
}

// 記録された画素の並び → 見た目の向き、への変換行列
const orientation = (o, w, h) =>
  new DOMMatrix(
    {
      2: [-1, 0, 0, 1, w, 0],
      3: [-1, 0, 0, -1, w, h],
      4: [1, 0, 0, -1, 0, h],
      5: [0, 1, 1, 0, 0, 0],
      6: [0, 1, -1, 0, h, 0],
      7: [0, -1, -1, 0, h, w],
      8: [0, -1, 1, 0, 0, w],
    }[o] || [1, 0, 0, 1, 0, 0],
  );

// メタ情報を外したデータを読めない時は、元のファイルをそのまま読む（色はブラウザの変換を通ることがある）。
// ブラウザが向きを適用していたら、記録された画素の並びに戻す
async function decode(file, im) {
  try {
    return await createImageBitmap(new Blob(im.clean, { type: im.mime }));
  } catch {}
  let bmp;
  try {
    bmp = await createImageBitmap(file, { colorSpaceConversion: "none" });
  } catch {
    throw Error(
      MSG.cantLoad,
    );
  }
  const o = im.exif.orient,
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
  if (!g) throw Error(MSG.tooBig);
  g.setTransform(orientation(o, w, h).inverse());
  g.drawImage(bmp, 0, 0);
  bmp.close();
  const r = await createImageBitmap(c);
  c.width = c.height = 0;
  return r;
}

async function stampFile(file, date, fmt, style, pos) {
  const im = await openImage(file),
    bmp = await decode(file, im);
  const w = bmp.width,
    h = bmp.height,
    o = im.exif.orient,
    c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw Error(MSG.tooBig);
  g.fillRect(w - 1, h - 1, 1, 1);
  if (!g.getImageData(w - 1, h - 1, 1, 1).data[3])
    throw Error(MSG.tooBig);
  g.clearRect(w - 1, h - 1, 1, 1);
  g.drawImage(bmp, 0, 0);
  bmp.close();
  g.setTransform(orientation(o, w, h).inverse());
  drawStamp(
    g,
    o >= 5 && o <= 8 ? h : w,
    o >= 5 && o <= 8 ? w : h,
    date,
    fmt,
    style,
    pos,
  );
  const raw = await new Promise((r) => c.toBlob(r, im.mime, im.quality));
  c.width = c.height = 0;
  if (!raw) throw Error(MSG.cantExport);
  if (raw.type !== im.mime)
    throw Error(
      MSG.noWebp,
    );
  return new Blob(
    im.rebuild(new Uint8Array(await raw.arrayBuffer()), w, h),
    { type: im.mime },
  );
}

// コピー用。見た目の向きに直して日付を入れ、PNGにする（クリップボードはPNGだけを受け付け、メタ情報は入らない）
async function stampPng(file, date, fmt, style, pos) {
  const im = await openImage(file),
    bmp = await decode(file, im);
  const o = im.exif.orient,
    t = o >= 5 && o <= 8,
    w = t ? bmp.height : bmp.width,
    h = t ? bmp.width : bmp.height,
    c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw Error(MSG.tooBig);
  g.setTransform(orientation(o, bmp.width, bmp.height));
  g.drawImage(bmp, 0, 0);
  bmp.close();
  g.resetTransform();
  drawStamp(g, w, h, date, fmt, style, pos);
  const png = await new Promise((r) => c.toBlob(r, "image/png"));
  c.width = c.height = 0;
  if (!png)
    throw Error(MSG.tooBig);
  return png;
}

// 日付のスタンプだけを、背景が透明なPNGにする。字の高さは170画素で、光のにじみの分の余白が付く
function stampOnly(date, fmt, style) {
  const S = 170 / SIZE,
    px = 170,
    e = S * EDGE - PAD * px,
    c = document.createElement("canvas");
  c.width = Math.ceil(
    (textW(formatDate(date, fmt), style) + PAD * 2) * px,
  );
  c.height = Math.ceil((1 + PAD * 2) * px);
  const g = c.getContext("2d");
  g.translate(c.width - S + e, c.height - S + e);
  drawStamp(g, S, S, date, fmt, style);
  return new Promise((r, f) =>
    c.toBlob((b) => (b ? r(b) : f(Error())), "image/png"),
  );
}

/* ---------- 日付の描画 ---------- */
// フィルムカメラの日付は、小さな表示器の光をフィルムに直接焼き付けたもの。
// 字の形を小さな作業用キャンバスに描き、光の広がり（芯・縁・もや）と粒子を画素ごとに計算してから写真に重ねる。
const STYLES = [
  ["seg", MSG.styles.seg],
  ["dot", MSG.styles.dot],
];
const SEG = {
  0: "abcdef",
  1: "bc",
  2: "abged",
  3: "abgcd",
  4: "fgbc",
  5: "afgcd",
  6: "afgedc",
  7: "abc",
  8: "abcdefg",
  9: "abcdfg",
  "-": "g",
};
// 5×7ドットの数字（上の行から。1文字5ビット）
const DOT = {
  0: "elnprhe",
  1: "4c4444e",
  2: "eh1248v",
  3: "eh161he",
  4: "26aiv22",
  5: "vgu11he",
  6: "68guhhe",
  7: "v124888",
  8: "ehhehhe",
  9: "ehhf12c",
  "-": "000v000",
};
const KIND = {
  seg: {
    digit: 0.84,
    body: 0.64,
    gap: 0.3,
    "'": 0.3,
    ".": 0.3,
    ":": 0.42,
    slant: 0.12,
    core: 0.03,
    halo: 0.085,
    red: [226, 26, 10],
    amber: [255, 200, 36],
  },
  dot: {
    digit: 6 / 7,
    body: 5 / 7,
    gap: 3 / 7,
    "'": 3 / 7,
    ".": 2 / 7,
    ":": 3 / 7,
    slant: 0,
    core: 0.014,
    halo: 0.045,
    red: [236, 74, 8],
    amber: [255, 194, 12],
  },
};
const kindOf = (st) => KIND[st] || KIND[STYLES[0][0]];
// 字の並び。空白が2つ続く時の2つ目は「消えている桁」なので、数字と同じ幅を取る
function layout(s, st) {
  const K = kindOf(st),
    a = [];
  let x = 0,
    sp = false,
    last = 0;
  for (const c of s) {
    const blank = c === " ",
      w = blank ? (sp ? K.digit : K.gap) : (K[c] ?? K.digit);
    if (!blank) {
      a.push([c, x]);
      last = x + (K[c] ? w * 0.6 : K.body);
    }
    sp = blank && !sp;
    x += w;
  }
  return { a, w: last };
}
const textW = (s, st) => layout(s, st).w;
function glyphs(s, st) {
  const P = new Path2D();
  if (kindOf(st) === KIND.dot) {
    const u = 1 / 7,
      d = u * 0.86,
      o = (u - d) / 2,
      sq = (X, Y) => P.rect(X + o, Y + o, d, d);
    for (const [c, x] of layout(s, st).a) {
      if (c === "'") {
        sq(x, 0);
        sq(x + u, 0);
        sq(x, u);
        sq(x + u, u);
        sq(x, u * 2);
      } else if (c === ".") sq(x, u * 6);
      else if (c === ":") {
        sq(x + u * 0.5, u * 2);
        sq(x + u * 0.5, u * 4);
      } else
        [...DOT[c]].forEach((v, r) => {
          const b = parseInt(v, 32);
          for (let i = 0; i < 5; i++)
            if ((b >> (4 - i)) & 1) sq(x + i * u, r * u);
        });
    }
    return P;
  }
  // 両端が丸い棒。角で隣の棒と離れている
  const t = 0.145,
    r = t / 2,
    W = 0.54,
    d = 0.128;
  const bar = (x1, y1, x2, y2) => {
    if (y1 === y2) {
      P.moveTo(x1, y1 - r);
      P.lineTo(x2, y1 - r);
      P.arc(x2, y1, r, -Math.PI / 2, Math.PI / 2);
      P.lineTo(x1, y1 + r);
      P.arc(x1, y1, r, Math.PI / 2, Math.PI * 1.5);
    } else {
      P.moveTo(x1 + r, y1);
      P.lineTo(x1 + r, y2);
      P.arc(x1, y2, r, 0, Math.PI);
      P.lineTo(x1 - r, y1);
      P.arc(x1, y1, r, Math.PI, Math.PI * 2);
    }
    P.closePath();
  };
  const dot = (X, Y, q) => {
    P.moveTo(X + q, Y);
    P.arc(X, Y, q, 0, Math.PI * 2);
    P.closePath();
  };
  const L = r,
    R = W - r,
    top = r,
    mid = 0.5,
    bot = 1 - r;
  for (const [c, x] of layout(s, st).a) {
    const S = {
      a: () => bar(x + L + d, top, x + R - d, top),
      g: () => bar(x + L + d, mid, x + R - d, mid),
      d: () => bar(x + L + d, bot, x + R - d, bot),
      f: () => bar(x + L, top + d, x + L, mid - d),
      b: () => bar(x + R, top + d, x + R, mid - d),
      e: () => bar(x + L, mid + d, x + L, bot - d),
      c: () => bar(x + R, mid + d, x + R, bot - d),
    };
    if (c === "'") bar(x + 0.08, r, x + 0.08, 0.2);
    else if (c === ".") dot(x + 0.08, 1 - r * 1.1, r * 1.1);
    else if (c === ":") {
      dot(x + 0.12, 0.31, r * 1.05);
      dot(x + 0.12, 0.71, r * 1.05);
    } else for (const k of SEG[c]) S[k]();
  }
  return P;
}
// ぼかし（箱形を3回＝ほぼガウス）。sはぼけの大きさ（画素）
function blur(src, W, H, s) {
  let a = Float32Array.from(src),
    b = new Float32Array(a.length);
  const r = Math.round((Math.sqrt(4 * s * s + 1) - 1) / 2);
  const pass = (f, t, n, m, sn, sm, get) => {
    for (let j = 0; j < m; j++) {
      const o = j * sm;
      for (let i = 0; i < n; i++) t[o + i * sn] = get(f, o, i, n, sn);
    }
  };
  const box = (f, t, n, m, sn, sm) => {
    const q = 1 / (r * 2 + 1);
    for (let j = 0; j < m; j++) {
      const o = j * sm;
      let sum = 0;
      for (let i = -r; i <= r; i++)
        sum += i < 0 || i >= n ? 0 : f[o + i * sn];
      for (let i = 0; i < n; i++) {
        t[o + i * sn] = sum * q;
        const p = i + r + 1,
          m0 = i - r;
        sum +=
          (p < n ? f[o + p * sn] : 0) - (m0 >= 0 ? f[o + m0 * sn] : 0);
      }
    }
  };
  if (r < 1) {
    if (s < 0.3) return a;
    const k = Math.min(1 / 3, (s * s) / 2);
    pass(
      a,
      b,
      W,
      H,
      1,
      W,
      (f, o, i, n) =>
        f[o + i] * (1 - 2 * k) +
        ((i ? f[o + i - 1] : 0) + (i < n - 1 ? f[o + i + 1] : 0)) * k,
    );
    pass(
      b,
      a,
      H,
      W,
      W,
      1,
      (f, o, i, n, sn) =>
        f[o + i * sn] * (1 - 2 * k) +
        ((i ? f[o + (i - 1) * sn] : 0) +
          (i < n - 1 ? f[o + (i + 1) * sn] : 0)) *
          k,
    );
    return a;
  }
  for (let i = 0; i < 3; i++) {
    box(a, b, W, H, 1, W);
    box(b, a, H, W, W, 1);
  }
  return a;
}
const PAD = 0.7,
  SIZE = 0.04,
  EDGE = 0.06;
// R は字の高さ（画素）、real は写真の上での字の高さ、light は下の写真の明るさを返す関数。
// 重ねる2枚（光として足す分と、明るい所で読めるように塗る分）を返す
function stampLayers(s, st, R, real, light) {
  const K = kindOf(st),
    W = Math.ceil((textW(s, st) + PAD * 2) * R),
    H = Math.ceil((1 + PAD * 2) * R),
    n = W * H;
  const mk = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return c;
  };
  const base = mk(),
    lit = mk(),
    g = base.getContext("2d", { willReadFrequently: true });
  g.setTransform(R, 0, 0, R, PAD * R, PAD * R);
  g.transform(1, 0, -K.slant, 1, K.slant, 0);
  g.fillStyle = "#fff";
  g.fill(glyphs(s, st));
  const im = g.getImageData(0, 0, W, H),
    px = im.data,
    A = new Float32Array(n);
  for (let i = 0; i < n; i++) A[i] = px[i * 4 + 3] / 255;
  const core = blur(A, W, H, K.core * R),
    halo = blur(A, W, H, K.halo * R),
    veil = blur(A, W, H, 0.28 * R);
  // 粒子。同じ日付・同じ大きさなら毎回同じ模様になる
  let seed = R;
  for (const c of s + st)
    seed = Math.imul(seed ^ c.charCodeAt(0), 0x9e3779b1) | 0;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const white = new Float32Array(n);
  for (let i = 0; i < n; i++) white[i] = rnd() + rnd() + rnd() - 1.5;
  const gs = R / 90,
    grain = blur(white, W, H, gs),
    amp = 0.3 * Math.min(1, real / 50) * Math.max(1, gs * 1.6);
  const out = lit.getContext("2d").createImageData(W, H),
    q = out.data,
    lum = blur(light(W, H), W, H, 0.12 * R);
  const step = (a, b, v) => {
    v = (v - a) / (b - a);
    return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
  };
  const [r0, g0, b0] = K.red,
    [r1, g1, b1] = K.amber;
  for (let i = 0; i < n; i++) {
    const j = i * 4,
      N = 1 + amp * grain[i],
      c = core[i] * N,
      h = halo[i] * N;
    if (h < 0.004 && veil[i] < 0.01) {
      px[j + 3] = 0;
      continue;
    }
    const t = step(0.28, 0.7, c),
      hot = step(0.8, 1.05, c),
      f = Math.min(1, h * 2.1 + veil[i] * 0.1);
    // 光として足す分: 芯は黄みの強い橙、縁は赤、その外はごく薄い赤のもや
    const R_ = r0 * f * (1 - t) + r1 * t,
      G_ = g0 * f * (1 - t) + (g1 + 34 * hot) * t,
      B_ = b0 * f * (1 - t) + (b1 + 56 * hot) * t,
      M = Math.max(R_, G_, B_, 1);
    q[j] = (R_ / M) * 255;
    q[j + 1] = (G_ / M) * 255;
    q[j + 2] = (B_ / M) * 255;
    q[j + 3] = M;
    // 塗る分: 光は白い所には写らず、実物は明るい背景で消える。ここでは読めることを優先し、背景が明るい所にだけ橙を塗る
    const e = step(0.16, 0.62, halo[i]),
      k = step(0.4, 0.85, lum[i]);
    px[j] = r0 + (255 - r0) * t;
    px[j + 1] = g0 + (148 - g0) * t;
    px[j + 2] = b0 + (b1 - b0) * t;
    px[j + 3] = 255 * Math.max(0.86 * t, 0.3 * e) * k;
  }
  g.putImageData(im, 0, 0);
  lit.getContext("2d").putImageData(out, 0, 0);
  return { base, lit, W, H };
}
// 日付の位置と大きさ。posは見た目の向きでの位置（x・yとも0〜1。余白を除いた動ける範囲の割合で、1,1が右下）
function stampRect(w, h, s, st, pos) {
  const short = Math.min(w, h),
    m = short * EDGE,
    tw = textW(s, st),
    px = Math.min(short * SIZE, (w - m * 2) / (tw + 0.1));
  const fx = w - m * 2 - tw * px,
    fy = h - m * 2 - px;
  return {
    m,
    tw,
    px,
    fx,
    fy,
    x: w - m - tw * px - (1 - (pos?.x ?? 1)) * fx,
    y: h - m - px - (1 - (pos?.y ?? 1)) * fy,
  };
}
function drawStamp(g, w, h, date, fmt, style, pos) {
  const s = formatDate(date, fmt);
  if (!s) return;
  const st = KIND[style] ? style : STYLES[0][0];
  const { tw, px, x, y } = stampRect(w, h, s, st, pos);
  if (px <= 0) return;
  const T = g.getTransform(),
    scale = Math.hypot(T.a, T.b);
  // 作業用キャンバスの字の高さは40〜140画素。小さい表示には縮め、大きい写真には拡大して重ねる（実物も写真よりぼけている）
  const real = px * scale,
    R = Math.max(40, Math.min(140, Math.round(real))),
    k = px / R,
    ox = x - PAD * px,
    oy = y - PAD * px;
  // 日付が乗る範囲の写真を作業用キャンバスと同じ大きさに写し取り、明るさを調べる（向きの変換が掛かっていても同じ範囲になる）
  const light = (W, H) => {
    const a = new Float32Array(W * H).fill(0.6);
    try {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const b = c.getContext("2d", { willReadFrequently: true });
      b.setTransform(
        new DOMMatrix()
          .scaleSelf(1 / k, 1 / k)
          .translateSelf(-ox, -oy)
          .multiplySelf(T.inverse()),
      );
      b.drawImage(g.canvas, 0, 0);
      const d = b.getImageData(0, 0, W, H).data;
      c.width = 0;
      // 光を足しても色が変わらないのは、どれかの色がすでに明るい所。いちばん明るい色で測る
      for (let i = 0; i < a.length; i++)
        a[i] = d[i * 4 + 3]
          ? Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255
          : 0.6;
    } catch {}
    return a;
  };
  const L = stampLayers(s, st, R, real, light);
  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.globalAlpha = 1;
  g.globalCompositeOperation = "screen";
  g.drawImage(L.lit, ox, oy, L.W * k, L.H * k);
  g.globalCompositeOperation = "source-over";
  g.drawImage(L.base, ox, oy, L.W * k, L.H * k);
  g.restore();
  L.base.width = L.lit.width = 0;
}
const FMT = ["ymd", "full", "dt"];
// 年月日の並び。日本語の画面は年月日で固定し、英語の画面はブラウザの地域の並びに合わせる
const ORDER = (() => {
  if (LANG !== "en") return "ymd";
  const o = new Intl.DateTimeFormat(navigator.language)
    .formatToParts(new Date(2001, 1, 3))
    .map((x) => ({ year: "y", month: "m", day: "d" })[x.type] || "")
    .join("");
  return o === "mdy" || o === "dmy" ? o : "ymd";
})();
function formatDate(v, f) {
  const a = /^(\d{4,})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(v || "");
  if (!a) return "";
  const [, y, m0, d0, H, M] = a,
    yy = `'${y.slice(-2)}`,
    mm = String(+m0).padStart(2),
    dd = String(+d0).padStart(2),
    s = { ymd: `${yy} ${mm} ${dd}`, mdy: `${mm} ${dd} ${yy}`, dmy: `${dd} ${mm} ${yy}` }[ORDER].trimStart(),
    full = { ymd: `${y}.${m0}.${d0}`, mdy: `${m0}.${d0}.${y}`, dmy: `${d0}.${m0}.${y}` }[ORDER];
  return { ymd: s, full, dt: `${s}  ${H}:${M}` }[f];
}

/* ---------- ZIP（無圧縮） ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++)
    n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
async function makeZip(list) {
  const body = [],
    dir = [];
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
    const head = (sig, extra) => {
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
      throw Error(
        MSG.zipTooBig,
      );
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

/* ---------- ZIPの読み込み ---------- */
async function readZip(file) {
  const tail = new Uint8Array(
    await file.slice(Math.max(0, file.size - 65557)).arrayBuffer(),
  );
  let e = tail.length - 22;
  while (e >= 0 && le32(tail, e) !== 0x06054b50) e--;
  if (e < 0) throw Error(MSG.zipBroken);
  const at = le32(tail, e + 16),
    len = le32(tail, e + 12);
  if (at === 0xffffffff)
    throw Error(MSG.zipHuge);
  const u = new Uint8Array(await file.slice(at, at + len).arrayBuffer()),
    u16 = (p) => u[p] | (u[p + 1] << 8),
    out = [];
  for (let p = 0; p + 46 <= u.length && le32(u, p) === 0x02014b50;) {
    const n = u16(p + 28),
      path = new TextDecoder().decode(u.subarray(p + 46, p + 46 + n)),
      name = path.split("/").pop();
    const method = u16(p + 10),
      size = le32(u, p + 20),
      head = le32(u, p + 42),
      t = u16(p + 12),
      d = u16(p + 14);
    p += 46 + n + u16(p + 30) + u16(p + 32);
    if (!name || name[0] === "." || path.startsWith("__MACOSX/"))
      continue;
    const time = +new Date(
      1980 + (d >> 9),
      ((d >> 5) & 15) - 1,
      d & 31,
      t >> 11,
      (t >> 5) & 63,
      (t & 31) * 2,
    );
    const f = {
      name,
      dir: path.slice(0, -name.length),
      async open() {
        const h = new Uint8Array(
            await file.slice(head, head + 30).arrayBuffer(),
          ),
          s = head + 30 + (h[26] | (h[27] << 8)) + (h[28] | (h[29] << 8));
        let b = file.slice(s, s + size);
        if (method === 8)
          b = await new Response(
            b
              .stream()
              .pipeThrough(new DecompressionStream("deflate-raw")),
          ).blob();
        else if (method) throw Error(MSG.zipMethod);
        return new File([b], name, { lastModified: time });
      },
    };
    out.push(f);
  }
  return out;
}
async function walk(e, out) {
  if (e.isFile) {
    const file = await new Promise((r, x) => e.file(r, x));
    out.push({
      name: file.name,
      dir: e.fullPath.slice(1, -e.name.length),
      open: async () => file,
    });
  } else {
    const rd = e.createReader();
    for (
      let b;
      (b = await new Promise((r, x) => rd.readEntries(r, x))).length;
    )
      for (const c of b) if (c.name[0] !== ".") await walk(c, out);
  }
}

/* ---------- 画面 ---------- */
{
  const $ = (i) => document.getElementById(i),
    KEY = "date-print-fmt",
    KEY2 = "date-print-style";
  let fmt = "ymd",
    style = STYLES[0][0],
    items = [],
    busy = "",
    stop = false,
    last = null,
    dl,
    asking = false,
    none = false;
  try {
    const v = localStorage.getItem(KEY);
    if (FMT.includes(v)) fmt = v;
    const u = localStorage.getItem(KEY2);
    if (STYLES.some((x) => x[0] === u)) style = u;
  } catch {}
  const canCopy = !!(navigator.clipboard?.write && window.ClipboardItem);
  const p2 = (n) => String(n).padStart(2, "0");
  const local = (t) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
  };
  const bytes = (n) =>
    n < 1e6
      ? `${Math.max(1, Math.round(n / 1e3))} KB`
      : `${(n / 1e6).toFixed(1)} MB`;
  const say = (t) => {
    $("msg").textContent = t || "";
    if (t) $("foot").hidden = false;
  };
  const copyStamp = (date) => {
    let p;
    say(MSG.copying);
    try {
      p = navigator.clipboard.write([
        new ClipboardItem({ "image/png": stampOnly(date, fmt, style) }),
      ]);
    } catch (e) {
      p = Promise.reject(e);
    }
    p.then(
      () =>
        say(
          MSG.stampCopied,
        ),
      (e) =>
        say(
          e?.name === "NotAllowedError"
            ? MSG.clipDenied
            : MSG.clipFailed,
        ),
    );
  };

  function sample() {
    const c = document.createElement("canvas"),
      w = (c.width = 1500),
      h = (c.height = 1000),
      g = c.getContext("2d");
    const grad = (a, b, ...s) => {
      const r = g.createLinearGradient(0, a, 0, b);
      s.forEach((x, i) => r.addColorStop(i / (s.length - 1), x));
      return r;
    };
    const blob = (col, pts) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, pts[0]);
      const n = pts.length - 1;
      for (let i = 1; i <= n; i++) {
        const x = (w * i) / n,
          q = (w * (i - 0.5)) / n;
        g.bezierCurveTo(q, pts[i - 1], q, pts[i], x, pts[i]);
      }
      g.lineTo(w, h);
      g.fill();
    };
    g.fillStyle = grad(0, 600, "#31527f", "#c07f92", "#f8b678");
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffe9bd";
    g.beginPath();
    g.arc(1010, 500, 74, 0, 7);
    g.fill();
    blob("#8d6f92", [520, 470, 540, 500, 560, 520, 490]);
    blob("#5d587f", [560, 530, 480, 570, 590, 570, 560]);
    g.fillStyle = grad(590, 1000, "#d99187", "#3d5478", "#1e3350");
    g.fillRect(0, 590, w, h);
    g.fillStyle = "#ffe0ac";
    for (let i = 0; i < 17; i++) {
      const y = 600 + i * 17,
        l = 150 - i * 5 + ((i * 53) % 60);
      g.globalAlpha = 0.85 - i * 0.04;
      g.fillRect(1010 - l / 2 + ((i * 37) % 30) - 15, y, l, 5);
    }
    g.globalAlpha = 1;
    g.fillStyle = "#182338";
    g.beginPath();
    g.moveTo(330, 690);
    g.lineTo(610, 690);
    g.quadraticCurveTo(580, 745, 540, 745);
    g.lineTo(380, 745);
    g.quadraticCurveTo(345, 735, 330, 690);
    g.fill();
    g.fillStyle = "#f7e5d2";
    g.beginPath();
    g.moveTo(462, 675);
    g.lineTo(462, 390);
    g.quadraticCurveTo(600, 540, 592, 675);
    g.fill();
    g.fillStyle = "#dba592";
    g.beginPath();
    g.moveTo(446, 675);
    g.lineTo(446, 440);
    g.quadraticCurveTo(370, 570, 352, 675);
    g.fill();
    blob("#101a2b", [850, 900, 930, 950, 975, 985, 990]);
    return c;
  }
  const demo = {
    pic: sample(),
    w: 1500,
    h: 1000,
    date: local(Date.now()),
    canvas: $("demo"),
  };
  function paint(i, c = i.canvas) {
    const w = Math.min(
      i.pic.width,
      Math.round(
        (c.clientWidth || 300) * Math.min(2, devicePixelRatio || 1),
      ),
    );
    c.width = w;
    c.height = Math.max(1, Math.round((w * i.h) / i.w));
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(i.pic, 0, 0, c.width, c.height);
    drawStamp(g, c.width, c.height, i.date, fmt, style, i.pos);
  }
  // 位置を変える。右下はnull（初期位置）として持つ
  function setPos(i, p) {
    i.pos = p && (p.x < 1 || p.y < 1) ? { x: p.x, y: p.y } : null;
    if (i.vis) paint(i);
    if (i === cur) paint(i, vc);
    keep();
  }

  /* 読み込んだ写真をこのブラウザ（IndexedDB）に残す。filesに元のファイル、stateに並び順・日付・位置を入れる。
   使えない時や書き込めない時は、残さずに動く */
  const db = new Promise((r) => {
    try {
      const q = indexedDB.open("date-print", 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore("files");
        q.result.createObjectStore("state");
      };
      q.onsuccess = () => r(q.result);
      q.onerror = q.onblocked = () => r(null);
    } catch {
      r(null);
    }
  });
  const tx = async (st, f) => {
    const d = await db;
    if (d)
      return new Promise((ok, ng) => {
        try {
          const t = d.transaction(st, "readwrite");
          f(t.objectStore(st));
          t.oncomplete = () => ok();
          t.onerror = t.onabort = () => ng(t.error);
        } catch (e) {
          ng(e);
        }
      });
  };
  const get = async (st, k) => {
    const d = await db;
    if (d)
      return new Promise((r) => {
        try {
          const q = d.transaction(st).objectStore(st).get(k);
          q.onsuccess = () => r(q.result);
          q.onerror = () => r();
        } catch {
          r();
        }
      });
  };
  // 続けて変えた時は、最後の値だけ書く
  let tm = 0;
  function keep() {
    clearTimeout(tm);
    tm = setTimeout(
      () =>
        tx("state", (s) =>
          s.put(
            items.map((i) => ({ id: i.id, date: i.date, pos: i.pos })),
            "list",
          ),
        ).catch(() => {}),
      300,
    );
  }
  async function store(list) {
    let full = false;
    for (const i of list)
      try {
        await tx("files", (s) =>
          s.put({ file: i.file, dir: i.dir }, i.id),
        );
      } catch (e) {
        if (e?.name === "QuotaExceededError") full = true;
      }
    if (full) say(MSG.willVanish);
  }
  async function restore() {
    const out = [];
    for (const k of (await get("state", "list")) || []) {
      const f = await get("files", k.id);
      if (f?.file)
        out.push({
          name: f.file.name,
          dir: f.dir,
          open: async () => f.file,
          keep: k,
        });
    }
    if (out.length) add(out);
  }

  /* 1枚表示。日付の位置はここで動かす。
   刻みは短い辺の2%で、右下からの距離で数える。左端・上端は刻みに関係なく端で止まる */
  const V = $("view"),
    vc = $("vc");
  let cur = null,
    drag = null;
  const geo = (i) => {
    const s = formatDate(i.date, fmt),
      r =
        s &&
        stampRect(i.w, i.h, s, KIND[style] ? style : STYLES[0][0], i.pos);
    return (
      r && {
        ...r,
        st: Math.min(i.w, i.h) * 0.02,
        fx: Math.max(0, r.fx),
        fy: Math.max(0, r.fy),
        ox: i.w - r.m - r.tw * r.px - r.x,
        oy: i.h - r.m - r.px - r.y,
      }
    );
  };
  const place = (i, r, ox, oy) =>
    setPos(i, {
      x: r.fx ? 1 - ox / r.fx : 1,
      y: r.fy ? 1 - oy / r.fy : 1,
    });
  function step(i, dx, dy) {
    const r = geo(i);
    if (!r) return;
    const f = (o, d, len) => {
      const n = o / r.st;
      return Math.min(
        len,
        Math.max(
          0,
          d > 0
            ? (Math.floor(n + 1e-6) + 1) * r.st
            : d < 0
              ? (Math.ceil(n - 1e-6) - 1) * r.st
              : o,
        ),
      );
    };
    place(i, r, f(r.ox, -dx, r.fx), f(r.oy, -dy, r.fy));
  }
  const snap = (o, len, st) => {
    const g = Math.min(len, Math.max(0, Math.round(o / st) * st));
    return Math.abs(len - o) < Math.abs(g - o) ? len : g;
  };
  function fit() {
    if (!cur) return;
    const s = $("stage"),
      k = Math.min(s.clientWidth / cur.w, s.clientHeight / cur.h);
    vc.style.width = `${cur.w * k}px`;
    vc.style.height = `${cur.h * k}px`;
    paint(cur, vc);
  }
  function view(i) {
    const a = document.activeElement,
      n = items.indexOf(i),
      many = items.length > 1;
    cur = i;
    drag = null;
    $("vmsg").textContent = "";
    $("vno").textContent = many ? `${n + 1} / ${items.length}` : "";
    $("vprev").hidden = $("vnext").hidden = $("vall").hidden = !many;
    $("vprev").disabled = !n;
    $("vnext").disabled = n === items.length - 1;
    if (!V.open) V.showModal();
    else if (a?.disabled) $(n ? "vprev" : "vnext").focus();
    fit();
  }
  V.onclose = () => {
    const i = cur;
    cur = drag = null;
    i?.btn.focus();
  };
  $("vclose").onclick = () => V.close();
  $("vprev").onclick = () => {
    const n = items.indexOf(cur);
    if (n > 0) view(items[n - 1]);
  };
  $("vnext").onclick = () => {
    const n = items.indexOf(cur);
    if (n < items.length - 1) view(items[n + 1]);
  };
  $("vreset").onclick = () => setPos(cur, null);
  $("vall").onclick = () => {
    for (const o of items) if (o !== cur) setPos(o, cur.pos);
    $("vmsg").textContent =
      MSG.aligned(items.length);
  };
  $("pad").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || !cur) return;
    const [a, c] = (b.dataset.step || b.dataset.to)
      .split(" ")
      .map(Number);
    b.dataset.step ? step(cur, a, c) : setPos(cur, { x: a, y: c });
  };
  V.onkeydown = (e) => {
    const d = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[e.key];
    if (!d || !cur) return;
    e.preventDefault();
    step(cur, ...d);
  };
  // 日付をつかんだ時だけドラッグする。動かした分を刻みに合わせる
  vc.onpointerdown = (e) => {
    if (e.button || !cur) return;
    const r = geo(cur);
    if (!r) return;
    const k = cur.w / vc.clientWidth,
      b = vc.getBoundingClientRect(),
      x = (e.clientX - b.left) * k,
      y = (e.clientY - b.top) * k,
      p = Math.max(r.px * 0.5, 16 * k);
    if (
      x < r.x - p ||
      x > r.x + r.tw * r.px + p ||
      y < r.y - p ||
      y > r.y + r.px + p
    )
      return;
    vc.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, k, r };
  };
  vc.onpointermove = (e) => {
    if (!drag) return;
    const { r, k } = drag,
      ox = snap(r.ox - (e.clientX - drag.x) * k, r.fx, r.st),
      oy = snap(r.oy - (e.clientY - drag.y) * k, r.fy, r.st),
      q = geo(cur);
    if (Math.abs(q.ox - ox) > 1e-6 || Math.abs(q.oy - oy) > 1e-6)
      place(cur, r, ox, oy);
  };
  vc.onpointerup = vc.onpointercancel = () => {
    drag = null;
  };
  new ResizeObserver(fit).observe($("stage"));
  // 見えている写真だけ描く
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        const i = e.target.item;
        i.vis = e.isIntersecting;
        if (i.vis) paint(i);
      }
    },
    { rootMargin: "300px" },
  );
  let raf = 0;
  const redraw = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (items.length)
        items.filter((i) => i.vis).forEach((i) => paint(i));
      else paint(demo);
    });
  };

  function tile(i) {
    const el = (t, p = {}) => Object.assign(document.createElement(t), p),
      d = el("div"),
      name = i.file.name;
    i.tile = el("div", { className: "tile", title: name, item: i });
    i.canvas = el("canvas");
    i.canvas.style.aspectRatio = `${i.w}/${i.h}`;
    i.btn = el("button", { type: "button", className: "open" });
    i.btn.setAttribute("aria-label", MSG.openLabel(name));
    i.btn.append(i.canvas);
    i.btn.onclick = () => view(i);
    const t = el("input", {
        type: "date",
        value: i.date.slice(0, 10),
        max: "9999-12-31",
      }),
      x = el("button", { type: "button", textContent: "×" });
    t.setAttribute("aria-label", MSG.dateLabel(name));
    x.setAttribute("aria-label", MSG.removeLabel(name));
    t.onchange = () => {
      if (t.value) i.date = t.value + i.date.slice(10);
      else t.value = i.date.slice(0, 10);
      show();
      keep();
    };
    x.onclick = () => {
      if (busy) return;
      items = items.filter((o) => o !== i);
      io.unobserve(i.tile);
      i.tile.remove();
      say("");
      show();
      tx("files", (s) => s.delete(i.id)).catch(() => {});
      keep();
    };
    d.append(t);
    if (!i.known)
      d.append(el("small", { textContent: MSG.noDate }));
    if (canCopy) {
      const c = el("button", {
        type: "button",
        className: "copy",
        textContent: MSG.copy,
      });
      c.setAttribute("aria-label", MSG.copyLabel(name));
      d.append(c);
      // SafariはクリックのなかでClipboardItemにPromiseを渡す形でないと拒否するので、awaitを挟まない
      c.onclick = () => {
        if (busy) return;
        let err, p;
        say(MSG.copying);
        try {
          p = navigator.clipboard.write([
            new ClipboardItem({
              "image/png": stampPng(
                i.file,
                i.date,
                fmt,
                style,
                i.pos,
              ).catch((e) => {
                err = e;
                throw e;
              }),
            }),
          ]);
        } catch (e) {
          p = Promise.reject(e);
        }
        p.then(
          () =>
            say(
              MSG.copied,
            ),
          (e) =>
            say(
              err
                ? MSG.sentence(err.message)
                : (e?.name === "NotAllowedError"
                    ? MSG.clipDenied
                    : MSG.clipFailed) +
                    MSG.rightClick,
            ),
        );
      };
      const s = el("button", {
        type: "button",
        className: "copy",
        textContent: MSG.copyDateOnly,
      });
      s.setAttribute("aria-label", MSG.copyDateLabel(name));
      d.append(s);
      s.onclick = () => copyStamp(i.date);
    }
    // 写真の情報。EXIFの文字列はtextContentで入れる
    const m = i.meta || {},
      ex = m.exif || {},
      dt = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(ex.date || "");
    const rows = [
      [MSG.camera, ex.camera],
      [MSG.size, MSG.sizeValue(i.w, i.h)],
      [
        MSG.format,
        {
          "image/jpeg": "JPEG",
          "image/png": "PNG",
          "image/webp": "WebP",
        }[m.mime],
      ],
      [MSG.fileSize, bytes(i.file.size)],
      [MSG.quality, m.est > 0 && MSG.qualityValue(Math.round(m.est * 100))],
      [
        MSG.shotAt,
        i.known && MSG.shotValue(dt),
      ],
    ].filter((r) => r[1]);
    const b = el("button", {
        type: "button",
        className: "copy",
        textContent: MSG.info,
      }),
      dl = el("dl", { hidden: true });
    b.setAttribute("aria-label", MSG.infoLabel(name));
    b.setAttribute("aria-expanded", "false");
    for (const [k, v] of rows)
      dl.append(
        el("dt", { textContent: k }),
        el("dd", { textContent: v }),
      );
    b.onclick = () => {
      dl.hidden = !dl.hidden;
      b.setAttribute("aria-expanded", String(!dl.hidden));
    };
    d.append(b, x);
    i.tile.append(i.btn, d, dl);
  }
  function show() {
    const n = items.length;
    $("start").hidden = n > 0;
    $("grid").hidden = !n;
    $("pick").hidden = !n;
    $("clear").hidden = !n;
    if (!n) $("clr").hidden = !($("clr2").hidden = true);
    $("grid").classList.toggle("solo", n === 1);
    if (n === 1)
      $("grid").style.setProperty("--ar", items[0].w / items[0].h);
    $("foot").hidden = !n && !canCopy && !$("msg").textContent;
    $("fmt").hidden = $("style").hidden = !n && !canCopy;
    $("save").hidden = !n;
    $("pick").disabled = $("pick0").disabled = !!busy;
    $("save").textContent =
      busy === "save"
        ? MSG.stop
        : n > 1
          ? MSG.saveAll(n)
          : MSG.save;
    $("save").disabled = busy !== "save" && !!busy;
    for (const v of FMT) {
      $("fmt-" + v).checked = v === fmt;
      $("fmt-" + v).nextSibling.textContent = formatDate(
        (items[0] || demo).date,
        v,
      );
    }
    for (const [v] of STYLES) $("style-" + v).checked = v === style;
    redraw();
  }
  async function add(list) {
    if (busy || !list.length) return;
    busy = "add";
    show();
    say(MSG.loading);
    const todo = [],
      bad = [];
    let heic = 0,
      other = 0,
      n = 0;
    for (const f of list) {
      if (!/\.zip$/i.test(f.name)) {
        todo.push(f);
        continue;
      }
      try {
        todo.push(...(await readZip(await f.open())));
      } catch (e) {
        bad.push(MSG.fileError(f.name, e.message));
      }
    }
    const ok = todo.filter((f) =>
      /\.(hei[cf])$/i.test(f.name)
        ? (heic++, false)
        : /\.(jpe?g|png|webp)$/i.test(f.name) || (other++, false),
    );
    if (!ok[0]?.keep)
      ok.sort((a, b) =>
        (a.dir + a.name).localeCompare(b.dir + b.name, "ja", {
          numeric: true,
        }),
      );
    for (const f of ok) {
      say(MSG.loadingN(++n, ok.length));
      try {
        const file = await f.open(),
          im = await openImage(file),
          img = new Image(),
          url = URL.createObjectURL(file);
        try {
          img.src = url;
          await img.decode();
        } catch {
          throw Error(MSG.cantShow);
        } finally {
          URL.revokeObjectURL(url);
        }
        const e = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(
            im.exif.date || "",
          ),
          known = !!(e && +e[1] && +e[2] && +e[3]);
        // 画面用の縮小画像。枚数が少ない時は大きく表示するので、大きめに持つ
        const w = img.naturalWidth,
          h = img.naturalHeight,
          k = Math.min(
            1,
            (items.length + ok.length > 4 ? 720 : 1600) / Math.max(w, h),
          ),
          pic = document.createElement("canvas"),
          pg = pic.getContext("2d");
        pic.width = Math.max(1, w * k);
        pic.height = Math.max(1, h * k);
        pg.imageSmoothingQuality = "high";
        pg.drawImage(img, 0, 0, pic.width, pic.height);
        const it = {
          id: f.keep?.id || `${Date.now()}-${Math.random()}`,
          pos: f.keep?.pos || null,
          file,
          dir: f.dir,
          w,
          h,
          pic,
          known,
          meta: { exif: im.exif, mime: im.mime, est: im.est },
          date: known
            ? `${e[1]}-${e[2]}-${e[3]}T${e[4]}:${e[5]}`
            : local(file.lastModified),
        };
        if (f.keep) it.date = f.keep.date;
        tile(it);
        items.push(it);
        $("grid").append(it.tile);
        $("grid").hidden = false;
        $("start").hidden = true;
        io.observe(it.tile);
      } catch (e) {
        bad.push(MSG.fileError(f.name, e.message));
      }
    }
    if (heic)
      bad.push(
        MSG.heicSkipped(heic),
      );
    if (other)
      bad.push(
        MSG.otherSkipped(other),
      );
    if (!ok.length && !bad.length)
      bad.push(MSG.noneFound);
    busy = "";
    say(bad.join("\n"));
    show();
    const fresh = items.filter((i) => !i.kept);
    fresh.forEach((i) => (i.kept = true));
    if (!list[0]?.keep) store(fresh);
    keep();
  }
  const wrap = (fs) =>
    [...fs].map((f) => ({ name: f.name, dir: "", open: async () => f }));
  async function dropped(dt) {
    const files = wrap(dt.files),
      es = [...dt.items]
        .filter((i) => i.kind === "file")
        .map((i) => i.webkitGetAsEntry?.())
        .filter(Boolean);
    if (!es.some((e) => e.isDirectory)) {
      if (files.length) return add(files);
      if (!busy)
        say(
          MSG.noFiles,
        );
      return;
    }
    const out = [];
    try {
      for (const e of es) await walk(e, out);
    } catch {
      return say(
        MSG.folderFailed,
      );
    }
    out.length ? add(out) : say(MSG.folderEmpty);
  }
  // claude.aiの中ではdownloadsだけが保存できる。window.claudeは後から現れることがあるので、使う時に確かめる
  function ask() {
    if (dl || asking || !window.claude?.use) return;
    asking = true;
    window.claude
      .use("downloads")
      .then(
        (d) => {
          dl = d;
          none = !d;
        },
        () => {
          none = true;
        },
      )
      .finally(() => {
        asking = false;
      });
  }
  async function ready() {
    if (dl || (!window.claude?.use && self === top)) return;
    say(MSG.preparing);
    none = false;
    for (
      const end = Date.now() + 1e4;
      !dl && !none && !stop && Date.now() < end;
      await new Promise((r) => setTimeout(r, 100))
    )
      ask();
    if (!dl && !stop) throw { code: "none" };
  }
  async function deliver(filename, data) {
    if (dl) return dl.save({ filename, data });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(data);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  }
  async function make() {
    const out = [],
      bad = [],
      used = new Set(),
      set = [...items];
    let n = 0;
    for (const i of set) {
      if (stop) return null;
      say(MSG.stamping(++n, set.length));
      try {
        const blob = await stampFile(i.file, i.date, fmt, style, i.pos),
          base = i.dir + i.file.name;
        let name = base;
        for (let k = 2; used.has(name.toLowerCase()); k++)
          name = base.replace(/(\.[^.]+)$/, `-${k}$1`);
        used.add(name.toLowerCase());
        out.push({ name, blob, time: i.file.lastModified });
      } catch (e) {
        bad.push(MSG.fileError(i.file.name, e.message));
      }
    }
    if (stop) return null;
    if (!out.length) throw Error(bad.join("\n").replace(MSG.endRe, ""));
    if (set.length === 1)
      return {
        name: out[0].name
          .split("/")
          .pop()
          .replace(/(\.[^.]+)$/, "-date$1"),
        blob: out[0].blob,
        count: 1,
        bad,
      };
    return {
      name: "date-print.zip",
      blob: await makeZip(out),
      count: out.length,
      bad,
    };
  }
  $("save").onclick = async () => {
    if (busy === "save") {
      stop = true;
      say(MSG.stopping);
      return;
    }
    if (busy || !items.length) return;
    busy = "save";
    stop = false;
    show();
    try {
      await ready();
      // 保存を取り消した後に同じ内容で押した時は、作り直さない
      const key = [
          fmt,
          style,
          ...items.map(
            (i) => i.date + (i.pos ? ` ${i.pos.x} ${i.pos.y}` : ""),
          ),
        ].join(),
        same =
          last &&
          last.key === key &&
          last.set.length === items.length &&
          last.set.every((x, n) => x === items[n]);
      if (!same) {
        last = null;
        const set = [...items],
          r = await make();
        if (r) last = { ...r, key, set };
      }
      if (last && !stop) {
        await deliver(last.name, last.blob);
        say(
          MSG.exported(last.count, bytes(last.blob.size)) +
            (last.bad.length
              ? `\n${MSG.notIncluded}\n${last.bad.join("\n")}`
              : ""),
        );
      } else say(MSG.stopped);
    } catch (e) {
      say(
        {
          none: canCopy
            ? MSG.saveNoneCopy
            : MSG.saveNone,
          declined: MSG.declined,
          rate_limited:
            MSG.rateLimited,
          too_large:
            MSG.tooLarge,
        }[e?.code] ||
          (e?.code
            ? MSG.saveOther
            : MSG.sentence(e?.message || MSG.saveFailed)),
      );
    }
    busy = "";
    show();
  };
  $("fmt").innerHTML = FMT.map(
    (v) =>
      `<label><input type="radio" name="fmt" id="fmt-${v}" value="${v}"><span></span></label>`,
  ).join("");
  $("fmt").onchange = (e) => {
    fmt = e.target.value;
    try {
      localStorage.setItem(KEY, fmt);
    } catch {}
    show();
  };
  $("style").innerHTML = STYLES.map(
    ([v, t]) =>
      `<label><input type="radio" name="style" id="style-${v}" value="${v}"><span>${t}</span></label>`,
  ).join("");
  $("style").onchange = (e) => {
    style = e.target.value;
    try {
      localStorage.setItem(KEY2, style);
    } catch {}
    show();
  };
  $("free").hidden = !canCopy;
  $("fdate").value = demo.date;
  $("fcopy").onclick = () => {
    if ($("fdate").value) copyStamp($("fdate").value);
  };
  $("pick").onclick = $("pick0").onclick = () => $("file").click();
  $("file").onchange = (e) => {
    const f = wrap(e.target.files);
    e.target.value = "";
    add(f);
  };
  addEventListener("dragover", (e) => {
    e.preventDefault();
    document.body.classList.add("over");
  });
  addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) document.body.classList.remove("over");
  });
  addEventListener("drop", (e) => {
    e.preventDefault();
    document.body.classList.remove("over");
    dropped(e.dataTransfer);
  });
  addEventListener("paste", (e) => {
    const f = e.clipboardData?.files;
    if (f?.length) {
      e.preventDefault();
      add(wrap(f));
    }
  });
  const ro = new ResizeObserver(redraw);
  ro.observe(document.body);
  $("clr").onclick = () => {
    $("clr").hidden = true;
    $("clr2").hidden = false;
    $("clrn").focus();
  };
  $("clrn").onclick = () => {
    $("clr2").hidden = true;
    $("clr").hidden = false;
    $("clr").focus();
  };
  $("clry").onclick = () => {
    if (busy) return;
    for (const i of items) io.unobserve(i.tile);
    items = [];
    last = null;
    $("grid").replaceChildren();
    say("");
    show();
    $("pick0").focus();
    clearTimeout(tm);
    tx("files", (s) => s.clear()).catch(() => {});
    tx("state", (s) => s.clear()).catch(() => {});
  };
  show();
  ask();
  restore();
}
