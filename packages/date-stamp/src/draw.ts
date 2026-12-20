// 日付の位置。x・y とも0〜1で、余白を除いた動ける範囲の割合（1,1 が右下）
export interface Pos {
  x: number;
  y: number;
}

// 日付の見え方の調整。省いた項目は、フィルムカメラに合わせた標準の値になる
export interface Look {
  // 字の高さと、写真の端からの余白。短い辺に対する割合
  size?: number;
  edge?: number;
  color?: StampColor;
  // にじみの強さ。1が標準で、0にすると芯だけになる
  glow?: number;
}

interface Kind {
  digit: number;
  body: number;
  gap: number;
  "'": number;
  ".": number;
  ":": number;
  slant: number;
  core: number;
  halo: number;
  // 7セグの線の太さ（字の高さに対する割合）。無ければ 0.145
  stroke?: number;
  // ドットの横の間隔と、点の大きさの半分（どちらも縦の間隔に対する割合）。無ければ 1 と 0.41
  pitch?: number;
  dot?: number;
  // 字の外に広く薄く広がる光の強さ。無ければ 0.1
  veil?: number;
  red: number[];
  amber: number[];
}

/* ---------- 日付の描画 ---------- */
// フィルムカメラの日付は、小さな表示器の光をフィルムに直接焼き付けたもの。
// 字の形を小さな作業用キャンバスに描き、光の広がり（芯・縁・もや）と粒子を画素ごとに計算してから写真に重ねる。
export const STYLES = ["seg", "dot", "thin"] as const;
export type StampStyle = (typeof STYLES)[number];
const SEG: Record<string, string> = {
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
const DOT: Record<string, string> = {
  0: "ehhhhhe",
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
const KIND: Record<StampStyle, Kind> = {
  seg: {
    digit: 0.84,
    body: 0.64,
    gap: 0.3,
    "'": 0.3,
    ".": 0.3,
    ":": 0.42,
    slant: 0.12,
    core: 0.012,
    halo: 0.04,
    stroke: 0.105,
    red: [232, 58, 12],
    amber: [255, 200, 36],
  },
  dot: {
    digit: 4.8 / 7,
    body: 3.85 / 7,
    gap: 3 / 7,
    "'": 2.4 / 7,
    ".": 2 / 7,
    ":": 3 / 7,
    slant: 0,
    core: 0.012,
    halo: 0.05,
    pitch: 0.78,
    dot: 0.35,
    veil: 0.5,
    red: [250, 145, 24],
    amber: [225, 170, 55],
  },
  // 90年代のコンパクトカメラに多い、線が細くて傾きのない7セグ
  thin: {
    digit: 0.84,
    body: 0.64,
    gap: 0.3,
    "'": 0.3,
    ".": 0.3,
    ":": 0.42,
    slant: 0,
    core: 0.012,
    halo: 0.05,
    stroke: 0.09,
    red: [165, 50, 15],
    amber: [215, 135, 30],
  },
};
export const COLORS = ["orange", "red", "yellow", "white"] as const;
export type StampColor = (typeof COLORS)[number];
// 縁と芯の色。橙は字の種類ごとの色（KIND）を使う
const TINT: Record<Exclude<StampColor, "orange">, number[][]> = {
  red: [
    [230, 20, 18],
    [255, 10, 12],
  ],
  yellow: [
    [140, 135, 45],
    [255, 245, 175],
  ],
  white: [
    [120, 140, 176],
    [246, 246, 240],
  ],
};
// 色によって形が違うもの。黄のドットの手本は、橙のドットより字が横に広い
const BY_COLOR: Record<string, Partial<Kind>> = {
  "dot:yellow": {
    digit: 6 / 7,
    body: 5 / 7,
    "'": 3 / 7,
    pitch: 1,
    dot: 0.41,
    halo: 0.07,
    veil: 0.1,
  },
  // 赤と白のドットには手本が無いので、橙のドットに合わせる前のにじみのまま
  "dot:red": { halo: 0.045, veil: 0.1 },
  "dot:white": { halo: 0.045, veil: 0.1 },
};
const kindOf = (st: string, color?: string): Kind => ({
  ...(KIND[st as StampStyle] || KIND[STYLES[0]]),
  ...BY_COLOR[`${st}:${color}`],
});
// 知らない種類は最初の種類として扱う
export const normalizeStyle = (st: string): StampStyle =>
  KIND[st as StampStyle] ? (st as StampStyle) : STYLES[0];
// 字の並び。空白が2つ続く時の2つ目は「消えている桁」なので、数字と同じ幅を取る
function layout(s: string, st: string, color?: string) {
  const K = kindOf(st, color),
    a: [string, number][] = [];
  let x = 0,
    sp = false,
    last = 0;
  for (const c of s) {
    const blank = c === " ",
      cw = (K as unknown as Record<string, number | undefined>)[c],
      w = blank ? (sp ? K.digit : K.gap) : (cw ?? K.digit);
    if (!blank) {
      a.push([c, x]);
      last = x + (cw ? w * 0.6 : K.body);
    }
    sp = blank && !sp;
    x += w;
  }
  return { a, w: last };
}
export const textW = (s: string, st: string, color?: string) =>
  layout(s, st, color).w;
// 字の形を、点や棒ごとの [形, 明るさ] で返す。
// 実物は LED ごとに明るさが少し違うので、点や棒ごとに明るさをわずかにばらつかせる。同じ日付なら毎回同じになる
function glyphs(s: string, st: string, color?: string) {
  const parts: [Path2D, number][] = [];
  let seed = 0;
  for (const c of s + st)
    seed = Math.imul(seed ^ c.charCodeAt(0), 0x9e3779b1) | 0;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const add = () => {
    const P = new Path2D();
    parts.push([P, 1 - 0.15 * rnd()]);
    return P;
  };
  const K = kindOf(st, color);
  if (normalizeStyle(st) === "dot") {
    // 角の丸い四角の点。q は点の大きさの半分、p は横の間隔（1マスに対する割合）
    const u = 1 / 7,
      q = u * (K.dot ?? 0.41),
      p = u * (K.pitch ?? 1);
    const sq = (X: number, Y: number) =>
      add().roundRect(X + u / 2 - q, Y + u / 2 - q, q * 2, q * 2, q * 0.35);
    for (const [c, x] of layout(s, st, color).a) {
      // アポストロフィは縦に3つの点（手本どおり）
      if (c === "'") {
        sq(x, 0);
        sq(x, u);
        sq(x, u * 2);
      } else if (c === ".") sq(x, u * 6);
      else if (c === ":") {
        sq(x + p * 0.5, u * 2);
        sq(x + p * 0.5, u * 4);
      } else
        [...DOT[c]].forEach((v, r) => {
          const b = parseInt(v, 32);
          for (let i = 0; i < 5; i++)
            if ((b >> (4 - i)) & 1) sq(x + i * p, r * u);
        });
    }
    return parts;
  }
  // 角を少し丸めた長方形の棒。角で隣の棒と離れている
  const t = K.stroke ?? 0.145,
    r = t / 2,
    W = 0.54,
    d = 0.128;
  const bar = (x1: number, y1: number, x2: number, y2: number) =>
    add().roundRect(x1 - r, y1 - r, x2 - x1 + t, y2 - y1 + t, r * 0.4);
  const dot = (X: number, Y: number, q: number) => {
    const P = add();
    P.moveTo(X + q, Y);
    P.arc(X, Y, q, 0, Math.PI * 2);
    P.closePath();
  };
  const L = r,
    R = W - r,
    top = r,
    mid = 0.5,
    bot = 1 - r;
  for (const [c, x] of layout(s, st, color).a) {
    const S: Record<string, () => void> = {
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
  return parts;
}
// ぼかし（箱形を3回＝ほぼガウス）。sはぼけの大きさ（画素）
type Get = (
  f: Float32Array,
  o: number,
  i: number,
  n: number,
  sn: number,
) => number;
function blur(
  src: ArrayLike<number>,
  W: number,
  H: number,
  s: number,
): Float32Array {
  let a = Float32Array.from(src),
    b = new Float32Array(a.length);
  const r = Math.round((Math.sqrt(4 * s * s + 1) - 1) / 2);
  const pass = (
    f: Float32Array,
    t: Float32Array,
    n: number,
    m: number,
    sn: number,
    sm: number,
    get: Get,
  ) => {
    for (let j = 0; j < m; j++) {
      const o = j * sm;
      for (let i = 0; i < n; i++) t[o + i * sn] = get(f, o, i, n, sn);
    }
  };
  const box = (
    f: Float32Array,
    t: Float32Array,
    n: number,
    m: number,
    sn: number,
    sm: number,
  ) => {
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
export const PAD = 0.7,
  SIZE = 0.035,
  EDGE = 0.06;
// R は字の高さ（画素）、real は写真の上での字の高さ、light は下の写真の明るさを返す関数。
// 重ねる2枚（光として足す分と、明るい所で読めるように塗る分）を返す
function stampLayers(
  s: string,
  st: string,
  R: number,
  real: number,
  light: (W: number, H: number) => Float32Array,
  look: Look,
) {
  const K = kindOf(st, look.color),
    glow = look.glow ?? 1,
    W = Math.ceil((textW(s, st, look.color) + PAD * 2) * R),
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
    g = base.getContext("2d", { willReadFrequently: true })!;
  g.setTransform(R, 0, 0, R, PAD * R, PAD * R);
  g.transform(1, 0, -K.slant, 1, K.slant, 0);
  g.fillStyle = "#fff";
  for (const [P, a] of glyphs(s, st, look.color)) {
    g.globalAlpha = a;
    g.fill(P);
  }
  g.globalAlpha = 1;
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
    amp = 0.45 * Math.min(1, real / 50) * Math.max(1, gs * 1.6);
  const out = lit.getContext("2d")!.createImageData(W, H),
    q = out.data,
    lum = blur(light(W, H), W, H, 0.12 * R);
  const step = (a: number, b: number, v: number) => {
    v = (v - a) / (b - a);
    return v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
  };
  const [[r0, g0, b0], [r1, g1, b1]] =
    look.color && look.color !== "orange"
      ? TINT[look.color]
      : [K.red, K.amber];
  for (let i = 0; i < n; i++) {
    const j = i * 4,
      N = 1 + amp * grain[i],
      c = core[i] * N,
      h = halo[i] * N;
    if (h < 0.004 && veil[i] < 0.01) {
      px[j + 3] = 0;
      continue;
    }
    // 明るい背景の上では、足した光で色が変わりにくく、芯も黄色く抜けない（手本で見られた）
    const bright = step(0.3, 0.8, lum[i]),
      tc = step(0.4, 0.85, c),
      t = tc * (1 - 0.75 * bright),
      hot = step(0.8, 1.05, c) * (1 - bright),
      f = Math.min(1, (h * 2.1 + veil[i] * (K.veil ?? 0.1)) * glow);
    // 光として足す分: 芯は黄みの強い橙、縁は赤、その外はごく薄い赤のもや
    const R_ = r0 * f * (1 - t) + r1 * t,
      G_ = g0 * f * (1 - t) + (g1 + 34 * hot) * t,
      B_ = b0 * f * (1 - t) + (b1 + 24 * hot) * t,
      M = Math.max(R_, G_, B_, 1);
    q[j] = (R_ / M) * 255;
    q[j + 1] = (G_ / M) * 255;
    q[j + 2] = (B_ / M) * 255;
    q[j + 3] = M;
    // 塗る分: 光は白い所には写らず、実物は明るい背景で薄くなる。読めなくならないよう、背景が明るい所にだけ淡い色を塗る
    const e = step(0.16, 0.62, halo[i]),
      k = step(0.4, 0.85, lum[i]),
      a = tc * 0.5;
    px[j] = 255 - (255 - (r0 + (r1 - r0) * a)) * 0.65;
    px[j + 1] = 255 - (255 - (g0 + (g1 - g0) * a)) * 0.65;
    px[j + 2] = 255 - (255 - (b0 + (b1 - b0) * a)) * 0.65;
    px[j + 3] = 255 * Math.max(0.6 * tc, 0.3 * e * Math.min(1, glow)) * k;
  }
  g.putImageData(im, 0, 0);
  lit.getContext("2d")!.putImageData(out, 0, 0);
  return { base, lit, W, H };
}
// 日付の位置と大きさ。posは見た目の向きでの位置（x・yとも0〜1。余白を除いた動ける範囲の割合で、1,1が右下）
export function stampRect(
  w: number,
  h: number,
  s: string,
  st: string,
  pos?: Pos | null,
  look: Look = {},
) {
  const short = Math.min(w, h),
    m = short * (look.edge ?? EDGE),
    tw = textW(s, st, look.color),
    px = Math.min(short * (look.size ?? SIZE), (w - m * 2) / (tw + 0.1));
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
// s は写真に入れる文字。位置と大きさは見た目の向きの w・h で決まる
export function drawStamp(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: string,
  style: string,
  pos?: Pos | null,
  look: Look = {},
) {
  if (!s) return;
  const st = normalizeStyle(style);
  const { tw, px, x, y } = stampRect(w, h, s, st, pos, look);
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
  const light = (W: number, H: number) => {
    const a = new Float32Array(W * H).fill(0.6);
    try {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const b = c.getContext("2d", { willReadFrequently: true })!;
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
  const L = stampLayers(s, st, R, real, light, look);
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
