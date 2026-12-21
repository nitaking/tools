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
  aboutPath: "/about/",
  aboutLabel: "このサイトについて",

  dateStampPath: "/date-stamp/",
  dateStampName: "フィルム日付",
  dateStampText:
    "写真にフィルムカメラ風の日付を焼き込みます。まとめてドロップすると、撮影日がすべての写真に入ります。",
  dateStampProPath: "/date-stamp-pro/",
  dateStampProName: "フィルム日付 Pro",
  dateStampProText:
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
  aboutPath: "/en/about/",
  aboutLabel: "About this site",

  dateStampPath: "/date-stamp/en/",
  dateStampName: "Date Stamp",
  dateStampText:
    "Adds a film camera date stamp to your photos. Drop them all at once, and each photo gets the date it was taken.",
  dateStampProPath: "/date-stamp-pro/en/",
  dateStampProName: "Date Stamp Pro",
  dateStampProText:
    "Set the size, position, color, and glow of the stamp directly on the photo. You can also choose the export quality and image size.",
};

export const messages = { ja, en };

// about.html の文言
const aboutJa = {
  lang: "ja",
  title: "このサイトについて | tools.nitaking.dev",
  description: "tools.nitaking.dev のツールが無料で使える理由と、写真の扱い。",
  path: "/about/",
  otherPath: "/en/about/",
  otherLang: "en",
  otherLabel: "English",
  homePath: "/",
  homeLabel: "ツール一覧",

  h1: "このサイトについて",
  body: `<h2>なぜ無料なのか</h2>
<p>写真の処理は、お使いのブラウザの中で行います。写真をサーバーに送らないので、こちらで写真を処理したり保管したりする費用がかかりません。サーバーの仕事は、ページのファイルを配ることだけです。</p>
<p>登録やログインもありません。</p>
<h2>写真の扱い</h2>
<p>写真はサーバーに送信しません。次に開いたときのために、読み込んだ写真と設定はお使いのブラウザの中に保存します。</p>
<h2>アクセス数の計測</h2>
<p>ページの閲覧数を Cloudflare Web Analytics で数えています。Cookie は使いません。</p>
<h2>ソースコード</h2>
<p>ソースコードは <a href="https://github.com/nitaking/tools">GitHub</a> で AGPL-3.0 として公開しています。不具合や要望は <a href="https://github.com/nitaking/tools/issues">Issues</a> で受け付けています。</p>`,
};

const aboutEn: typeof aboutJa = {
  lang: "en",
  title: "About this site | tools.nitaking.dev",
  description: "Why the tools on tools.nitaking.dev are free, and what happens to your photos.",
  path: "/en/about/",
  otherPath: "/about/",
  otherLang: "ja",
  otherLabel: "日本語",
  homePath: "/en/",
  homeLabel: "All tools",

  h1: "About this site",
  body: `<h2>Why is it free?</h2>
<p>Your browser processes your photos. The photos are never sent to a server, so there is no cost for processing or storing them. The server only sends the files of the page.</p>
<p>There is no sign-up or login.</p>
<h2>Your photos</h2>
<p>Your photos are never uploaded. The loaded photos and settings are saved in your browser, so that they are still there the next time you open the tool.</p>
<h2>Page views</h2>
<p>The site counts page views with Cloudflare Web Analytics, which uses no cookies.</p>
<h2>Source code</h2>
<p>The source code is on <a href="https://github.com/nitaking/tools">GitHub</a> under the AGPL-3.0 license. Report bugs and requests in <a href="https://github.com/nitaking/tools/issues">Issues</a>.</p>`,
};

export const about = { ja: aboutJa, en: aboutEn };
