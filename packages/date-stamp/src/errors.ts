// 文言は持たない。使う側が code を自分の言語の文に置き換える

export type StampErrorCode =
  | "jpegBroken"
  | "animWebp"
  | "heic"
  | "notImage"
  | "cantLoad"
  | "tooBig"
  | "cantExport"
  | "noWebp";

export class StampError extends Error {
  readonly code: StampErrorCode;
  constructor(code: StampErrorCode) {
    super(code);
    this.name = "StampError";
    this.code = code;
  }
}

// 保存の時に元の写真から変わる点
export type NoteCode = "noteAux" | "noteRgb" | "note16" | "noteAnim";
