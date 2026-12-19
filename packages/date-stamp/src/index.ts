// 写真の上に載る部分だけを持つ。画面の部品と CSS は持たず、canvas は計算と書き出しにだけ使う
export { StampError, type NoteCode, type StampErrorCode } from "./errors";
export {
  FORMATS,
  dateOrder,
  formatDate,
  type DateFormat,
  type DateOrder,
} from "./format";
export { openImage, rotation, type Exif, type OpenedImage } from "./image";
export {
  COLORS,
  STYLES,
  drawStamp,
  normalizeStyle,
  stampRect,
  type Look,
  type Pos,
  type StampColor,
  type StampStyle,
} from "./draw";
export {
  fitSize,
  stampFile,
  stampOnly,
  stampPng,
  type ExportOptions,
} from "./stamp";
