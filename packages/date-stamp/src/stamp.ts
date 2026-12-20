import { EDGE, PAD, SIZE, drawStamp, textW, type Look, type Pos } from "./draw";
import { StampError } from "./errors";
import { stripGps } from "./gps";
import { decode, openImage, orientation, rotation } from "./image";

export interface ExportOptions {
  look?: Look;
  // 書き出す画質（0〜1）。省くと元の写真に合わせる。PNG には効かない
  quality?: number;
  // 長い辺の上限（画素）。元より大きい値なら縮めない
  longEdge?: number;
  // 撮影場所の座標を消す
  dropGps?: boolean;
}

// 長い辺を longEdge に収めた大きさ
export function fitSize(w: number, h: number, longEdge?: number) {
  const k = longEdge ? Math.min(1, longEdge / Math.max(w, h)) : 1;
  return k === 1
    ? [w, h]
    : [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

// 元の形式・画素数・メタ情報のまま、日付を入れたファイルを作る。
// turn は右へ90度ずつ回す回数（0〜3）。EXIF の向きは書き換えず、画素の並びを変えて回す
export async function stampFile(
  file: Blob,
  text: string,
  style: string,
  pos?: Pos | null,
  turn = 0,
  opt: ExportOptions = {},
): Promise<Blob> {
  if (opt.dropGps) file = await stripGps(file);
  const im = await openImage(file),
    bmp = await decode(file, im);
  const o = im.exif.orient ?? 0,
    t = o >= 5 && o <= 8,
    vw = t ? bmp.height : bmp.width,
    vh = t ? bmp.width : bmp.height,
    odd = turn % 2 === 1,
    w = odd ? bmp.height : bmp.width,
    h = odd ? bmp.width : bmp.height,
    [cw, ch] = fitSize(w, h, opt.longEdge),
    c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const g = c.getContext("2d");
  if (!g) throw new StampError("tooBig");
  g.fillRect(cw - 1, ch - 1, 1, 1);
  if (!g.getImageData(cw - 1, ch - 1, 1, 1).data[3])
    throw new StampError("tooBig");
  g.clearRect(cw - 1, ch - 1, 1, 1);
  const back = new DOMMatrix()
    .scale(cw / w, ch / h)
    .multiply(orientation(o, w, h).inverse());
  if (cw !== w) g.imageSmoothingQuality = "high";
  g.setTransform(
    back
      .multiply(rotation(turn, vw, vh))
      .multiply(orientation(o, bmp.width, bmp.height)),
  );
  g.drawImage(bmp, 0, 0);
  bmp.close();
  g.setTransform(back);
  drawStamp(g, odd ? vh : vw, odd ? vw : vh, text, style, pos, opt.look);
  const raw = await new Promise<Blob | null>((r) =>
    c.toBlob(r, im.mime, opt.quality ?? im.quality),
  );
  c.width = c.height = 0;
  if (!raw) throw new StampError("cantExport");
  if (raw.type !== im.mime)
    throw new StampError("noWebp");
  return new Blob(
    im.rebuild(new Uint8Array(await raw.arrayBuffer()), cw, ch),
    { type: im.mime },
  );
}

// コピー用。見た目の向きに直して日付を入れ、PNGにする（クリップボードはPNGだけを受け付け、メタ情報は入らない）
export async function stampPng(
  file: Blob,
  text: string,
  style: string,
  pos?: Pos | null,
  turn = 0,
  opt: ExportOptions = {},
): Promise<Blob> {
  const im = await openImage(file),
    bmp = await decode(file, im);
  const o = im.exif.orient ?? 0,
    t = o >= 5 && o <= 8,
    vw = t ? bmp.height : bmp.width,
    vh = t ? bmp.width : bmp.height,
    odd = turn % 2 === 1,
    w = odd ? vh : vw,
    h = odd ? vw : vh,
    c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw new StampError("tooBig");
  g.setTransform(
    rotation(turn, vw, vh).multiply(orientation(o, bmp.width, bmp.height)),
  );
  g.drawImage(bmp, 0, 0);
  bmp.close();
  g.resetTransform();
  drawStamp(g, w, h, text, style, pos, opt.look);
  const png = await new Promise<Blob | null>((r) =>
    c.toBlob(r, "image/png"),
  );
  c.width = c.height = 0;
  if (!png)
    throw new StampError("tooBig");
  return png;
}

// 日付のスタンプだけを、背景が透明なPNGにする。字の高さは170画素で、光のにじみの分の余白が付く
export function stampOnly(
  text: string,
  style: string,
  look: Look = {},
): Promise<Blob> {
  const S = 170 / SIZE,
    px = 170,
    e = S * EDGE - PAD * px,
    c = document.createElement("canvas");
  c.width = Math.ceil(
    (textW(text, style, look.color) + PAD * 2) * px,
  );
  c.height = Math.ceil((1 + PAD * 2) * px);
  const g = c.getContext("2d")!;
  g.translate(c.width - S + e, c.height - S + e);
  drawStamp(g, S, S, text, style, null, look);
  return new Promise<Blob>((r, f) =>
    c.toBlob((b) => (b ? r(b) : f(Error())), "image/png"),
  );
}
