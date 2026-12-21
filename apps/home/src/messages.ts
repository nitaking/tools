// 画面の文言。index.html の {{名前}} に入る（build.mjs）

const ja = {
  lang: "ja",
  title: "ブラウザで動く小さなツール | tools.nitaking.dev",
  description:
    "写真にフィルムカメラ風の日付を入れる「フィルム日付」など、ブラウザの中だけで動く小さなツールの一覧。",
  path: "/",
  otherPath: "/en/",
  otherLang: "en",
  otherLabel: "English",

  h1: "ブラウザで動く小さなツール",
  lead: "写真はブラウザの中だけで処理し、外部に送信しません。",

  dateStampPath: "/date-stamp/",
  dateStampName: "フィルム日付",
  dateStampText:
    "写真にフィルムカメラ風の日付を焼き込みます。まとめてドロップすると、撮影日がすべての写真に入ります。",
  dateStampEditorPath: "/date-stamp-editor/",
  dateStampEditorName: "フィルム日付 Editor",
  dateStampEditorText:
    "日付の大きさ・位置・色・にじみを、写真の上で直接決められます。画質と画像サイズも指定できます。",
};

const en: typeof ja = {
  lang: "en",
  title: "Small tools that run in your browser | tools.nitaking.dev",
  description:
    "A list of small tools that run entirely in your browser, including Date Stamp, which adds a film camera date stamp to photos.",
  path: "/en/",
  otherPath: "/",
  otherLang: "ja",
  otherLabel: "日本語",

  h1: "Small tools that run in your browser",
  lead: "Your photos are processed in your browser and are never uploaded.",

  dateStampPath: "/date-stamp/en/",
  dateStampName: "Date Stamp",
  dateStampText:
    "Adds a film camera date stamp to your photos. Drop them all at once, and each photo gets the date it was taken.",
  dateStampEditorPath: "/date-stamp-editor/en/",
  dateStampEditorName: "Date Stamp Editor",
  dateStampEditorText:
    "Set the size, position, color, and glow of the stamp directly on the photo. You can also choose the export quality and image size.",
};

export const messages = { ja, en };
