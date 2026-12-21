// 画面の文言。値が文字列の項目は index.html の {{名前}} にも入る（build.mjs）。
// エラーの文は文末の句点を付けずに書き、表示する側で sentence / fileError を通す。

const ja = {
  lang: "ja",
  title: "フィルム日付",
  description:
    "写真にフィルムカメラ風の日付を焼き込むツール。写真・フォルダ・ZIPをまとめてドロップすると、撮影日がすべての写真に入り、1回の操作で保存できる。",
  search:
    "写真にフィルムカメラ風の日付を焼き込むツール。写真・フォルダ・ZIPをまとめてドロップすると、撮影日がすべての写真に入り、1回の操作で保存できる。コピーした写真の貼り付けと、日付を入れた写真のクリップボードへのコピーにも対応。日付のスタンプだけを背景が透明な画像でコピーして、Canvaなどに貼ることもできる。日付の字と色は、橙セグ・赤セグ・橙細セグ・橙ドット・黄ドットの5種類から、見本を見て選べる。ピクセル数とEXIFなどのメタ情報を引き継ぐ。読み込んだ写真はブラウザの中に保存し、再読み込みしても残る。日付の位置は写真を1枚ずつ開き、ドラッグか矢印ボタンで動かせる。四隅へも一度に移せる。写真ごとにカメラの機種・画像サイズ・画質などの情報を見られる。左に写真の一覧、右に日付の見た目と保存ボタンが並ぶ画面。date stamp, film camera, batch, EXIF, clipboard, copy, paste.",
  path: "/date-stamp/",
  otherPath: "/date-stamp/en/",
  otherLang: "en",
  otherLabel: "English",
  homePath: "/",
  homeLabel: "ツール一覧",

  h1: "フィルム日付",
  add: "写真を追加",
  demoAlt: "右下にオレンジ色の日付が入ったサンプル写真",
  heading: "写真をまとめて<wbr />ドロップ",
  headingTouch: "写真を選ぶだけで<wbr />日付が入る",
  leadTouch: "何枚でも大丈夫です。撮影日がすべての写真に入ります。",
  dropHere: "ここにドロップして追加",
  lead: "何枚でも、フォルダごとでも大丈夫です。撮影日がすべての写真に入ります。",
  pick: "写真を選ぶ",
  zipNote:
    "Googleフォトからまとめてダウンロードしたファイルは、ZIPのままドロップできます。コピーした写真は、Ctrl+V（Macは⌘+V）で貼り付けられます。",
  privacyNote:
    "写真はこのブラウザの中だけで処理し、外部に送信しません。読み込んだ写真はこのブラウザに保存され、次に開いた時も表示されます。写真の「…」か「すべて外す」で消せます。",
  gridLabel: "日付を入れた写真",
  clearAll: "すべて外す",
  undo: "元に戻す",
  panelLabel: "日付の見た目と保存",
  progressLabel: "進み具合",
  viewLabel: "日付の位置と写真の向き",
  prev: "前へ",
  next: "次へ",
  close: "閉じる",
  toTopLeft: "左上の隅へ",
  up: "上へ",
  toTopRight: "右上の隅へ",
  left: "左へ",
  right: "右へ",
  toBottomLeft: "左下の隅へ",
  down: "下へ",
  toBottomRight: "右下の隅へ",
  dragHint: "日付はドラッグでも動かせます。",
  useForAll: "全部の写真にこの位置を使う",
  resetPos: "位置を戻す",
  turnRight: "写真を右に回転",
  fmtLabel: "日付の形",
  styleLabel: "日付の字と色",
  freeHeading: "日付だけを画像でコピーする",
  freeLabel: "スタンプにする日付",
  copyDateOnly: "日付だけコピー",

  presets: {
    "seg-orange": "橙セグ",
    "seg-red": "赤セグ",
    "thin-orange": "橙細セグ",
    "dot-orange": "橙ドット",
    "dot-yellow": "黄ドット",
  },

  aboutHeading: "実物を測って作った日付",
  aboutBody: `<p>本ツールが描く日付は、フィルムカメラが実際に焼き込んだ日付14点を計測し、その結果に合わせて調整したものである。14点すべてを実物と並べて比較したところ、色の一致度は平均93%（範囲85〜98%、n=14）であった。</p>
<ul class="stats">
<li><span>測った実物の写真</span><b>14<small>枚</small></b></li>
<li><span>写真を撮ったカメラ</span><b>5<small>機種以上</small></b></li>
<li><span>橙ドットで試した色</span><b>75<small>通り</small></b></li>
<li><span>色の一致度の平均</span><b>93<small>%</small></b><em>写真ごとに85〜98%</em></li>
</ul>
<h3>方法</h3>
<p>対象は、Flickrで公開されているフィルム写真14点である。少なくとも5機種のカメラで撮影されており、日付の表示は橙と赤の7セグメント、橙の細い7セグメント、橙と黄のドットの5種類に分かれる。各写真から日付の部分を切り出し、字の高さ、線の太さ、字の幅、芯と縁の色を計測した。</p>
<p>比較には、本ツールで同じ日付を同じ字の高さで描いた画像を用いた。背景は、実物の日付の背景と同じ色とざらつきをもつ単色とした。色の一致度は、芯と縁の色を赤・緑・青の各256階調で比べ、差の平均が0のとき100%、255のとき0%とする指標である。</p>
<h3>結果</h3>
<p>図1〜5に、14点すべての比較を示す。左が実物、右が本ツールである。撮影者名の横の数値は、その写真の色の一致度を表す。</p>
<figure><div class="cols"><span>実物</span><span>本ツール</span></div><img src="/date-stamp/compare-seg-orange.webp" alt="橙セグの比較。左が実物、右が本ツール" width="888" height="325" loading="lazy"><figcaption><b>図1 橙セグ</b> 実物の写真（上から）：<a href="https://www.flickr.com/photos/beccatheswimmer/25919108412/" target="_blank" rel="noopener">beccachairin</a> <span class="score">94%</span>、<a href="https://www.flickr.com/photos/90524886@N00/34355076422/" target="_blank" rel="noopener">Mindori Photographic</a> <span class="score">97%</span></figcaption></figure>
<figure><div class="cols"><span>実物</span><span>本ツール</span></div><img src="/date-stamp/compare-seg-red.webp" alt="赤セグの比較。左が実物、右が本ツール" width="888" height="568" loading="lazy"><figcaption><b>図2 赤セグ</b> 実物の写真（上から）：<a href="https://www.flickr.com/photos/90524886@N00/26839163982/" target="_blank" rel="noopener">Mindori Photographic</a> <span class="score">98%</span>、<a href="https://www.flickr.com/photos/90524886@N00/26899560156/" target="_blank" rel="noopener">Mindori Photographic</a> <span class="score">96%</span>、<a href="https://www.flickr.com/photos/andyb/53716070863/" target="_blank" rel="noopener">helloandyhihi</a> <span class="score">94%</span>、<a href="https://www.flickr.com/photos/195367010@N08/55709531202/" target="_blank" rel="noopener">somogyi.laszlo</a> <span class="score">91%</span></figcaption></figure>
<figure><div class="cols"><span>実物</span><span>本ツール</span></div><img src="/date-stamp/compare-thin-orange.webp" alt="橙細セグの比較。左が実物、右が本ツール" width="888" height="398" loading="lazy"><figcaption><b>図3 橙細セグ</b> 実物の写真（上から）：<a href="https://www.flickr.com/photos/beccatheswimmer/23601756320/" target="_blank" rel="noopener">beccachairin</a> <span class="score">89%</span>、<a href="https://www.flickr.com/photos/beccatheswimmer/23269280884/" target="_blank" rel="noopener">beccachairin</a> <span class="score">88%</span>、<a href="https://www.flickr.com/photos/agdemesa/9704028339/" target="_blank" rel="noopener">agdemesaphoto</a> <span class="score">95%</span>（CC BY-NC-ND 2.0）</figcaption></figure>
<figure><div class="cols"><span>実物</span><span>本ツール</span></div><img src="/date-stamp/compare-dot-orange.webp" alt="橙ドットの比較。左が実物、右が本ツール" width="888" height="577" loading="lazy"><figcaption><b>図4 橙ドット</b> 実物の写真（上から）：<a href="https://www.flickr.com/photos/153721585@N08/27046217219/" target="_blank" rel="noopener">acxmcc</a> <span class="score">96%</span>、<a href="https://www.flickr.com/photos/153721585@N08/38791407742/" target="_blank" rel="noopener">acxmcc</a> <span class="score">85%</span>、<a href="https://www.flickr.com/photos/148736043@N05/33130895410/" target="_blank" rel="noopener">hashbrownbby</a> <span class="score">93%</span>、<a href="https://www.flickr.com/photos/charleylhasa/5715923037/" target="_blank" rel="noopener">Charley Lhasa</a> <span class="score">88%</span>（CC BY-NC-SA 2.0）</figcaption></figure>
<figure><div class="cols"><span>実物</span><span>本ツール</span></div><img src="/date-stamp/compare-dot-yellow.webp" alt="黄ドットの比較。左が実物、右が本ツール" width="888" height="105" loading="lazy"><figcaption><b>図5 黄ドット</b> 実物の写真：<a href="https://www.flickr.com/photos/redspotted/47403781521/" target="_blank" rel="noopener">redspotted</a> <span class="score">95%</span></figcaption></figure>
<p>実物の写真は、比較のために日付の部分だけを引用した。写真の権利はそれぞれの撮影者にある。</p>
<p>形の計測値を表1に示す。本ツールの値は、いずれも実物の範囲内にある。</p>
<table>
<caption>表1 形の比較</caption>
<tr><th scope="col">項目</th><th scope="col">実物</th><th scope="col">本ツール</th></tr>
<tr><th scope="row">字の高さ（写真の短い辺に対する割合）</th><td>2.5〜5%</td><td>3.5%</td></tr>
<tr><th scope="row">7セグメントの線の太さ（字の高さに対する割合）</th><td>9〜21%</td><td>10.5%（橙細セグは9%）</td></tr>
<tr><th scope="row">ドット表示の字の幅（字の高さに対する割合）</th><td>約48〜71%</td><td>57%（黄ドットは71%）</td></tr>
<tr><th scope="row">橙ドットの字送り（字の高さに対する割合）</th><td>64〜80%</td><td>72%</td></tr>
<tr><th scope="row">橙ドットの点の幅（字の高さに対する割合）</th><td>9.8〜12.2%</td><td>11.8〜12.1%</td></tr>
<tr><th scope="row">橙ドットの点の縁がぼける幅（字の高さが約30pxの時）</th><td>1.30〜1.61px</td><td>1.32〜1.52px</td></tr>
</table>
<p>色の一致度をスタイル別にまとめたものが表2である。平均は91〜96%で、最も低い写真でも85%であった。</p>
<table>
<caption>表2 色の一致度</caption>
<tr><th scope="col">スタイル</th><th scope="col">測った実物</th><th scope="col">一致度の平均</th><th scope="col">写真ごとの幅</th></tr>
<tr><th scope="row">橙セグ</th><td>2枚</td><td>96%</td><td>94〜97%</td></tr>
<tr><th scope="row">赤セグ</th><td>4枚</td><td>94%</td><td>91〜98%</td></tr>
<tr><th scope="row">橙細セグ</th><td>3枚</td><td>91%</td><td>88〜95%</td></tr>
<tr><th scope="row">橙ドット</th><td>4枚</td><td>91%</td><td>85〜96%</td></tr>
<tr><th scope="row">黄ドット</th><td>1枚</td><td>95%</td><td>—</td></tr>
</table>
<h3>限界</h3>
<p>色の一致度は色だけを対象とし、線の太さや字の間隔といった形の違いを含まない。また、無関係な2色でも0%にはならないため、値は高めに出る。</p>
<p>実物の側にもばらつきがある。橙ドットの実物4点は、芯の色が互いに最大96階調異なる。したがって、1つの設定ですべての実物に一致させることはできない。</p>
<p>黄ドットは実物が1点のみであり、ほかの個体にも当てはまるかは確認できていない。</p>
<h3>スタイル</h3>
<dl>
<dt>橙セグ</dt><dd>橙色の7セグメント表示である。</dd>
<dt>赤セグ</dt><dd>赤い7セグメント表示である。</dd>
<dt>橙細セグ</dt><dd>線の細い、橙色の7セグメント表示である。</dd>
<dt>橙ドット</dt><dd>点の集まりで数字を作る、橙色の表示である。</dd>
<dt>黄ドット</dt><dd>黄色い点で数字を作る表示である。</dd>
</dl>`,

  jpegBroken: "JPEGの構造を読み取れませんでした",
  noteAux: "HDR表示用などの補助画像は引き継げません。",
  noteRgb: "RGBに変換して保存します。",
  note16: "1色16ビットの画像は8ビットで保存します。",
  noteAnim: "アニメーションは最初のコマだけ保存します。",
  animWebp: "アニメーションWebPには対応していません",
  heic: "HEICなどの形式には対応していません。JPEGに書き出してから選んでください",
  notImage: "JPEG・PNG・WebPの画像を選んでください",
  cantLoad:
    "この写真は読み込めませんでした。別の形式で保存し直してから試してください",
  tooBig: "画像が大きすぎて、このブラウザでは処理できません",
  cantExport: "画像を書き出せませんでした",
  noWebp:
    "このブラウザはWebPの書き出しに対応していません。ChromeかFirefoxで開いてください",
  cantShow: "画像を表示できません",
  zipTooBig: "合計が4GBを超えるため、ZIPにできません。枚数を減らしてください",
  zipBroken: "ZIPを読み取れませんでした",
  zipHuge: "ZIPが大きすぎます。分けてダウンロードしてください",
  zipMethod: "対応していない圧縮形式です",

  copying: "コピーしています",
  stampCopied:
    "日付のスタンプをコピーしました。貼り付け先でCtrl+V（Macは⌘+V）を押してください。",
  copied: "コピーしました。貼り付け先でCtrl+V（Macは⌘+V）を押してください。",
  clipDenied:
    "クリップボードの使用が許可されていないため、コピーできませんでした。",
  clipFailed: "このブラウザではコピーできませんでした。",
  rightClick:
    "写真を右クリックして「画像をコピー」を選ぶと、画面に表示中の大きさ（元より小さい画像）でコピーできます。",
  willVanish: "一部の写真は、再読み込みすると消えます。",
  aligned: (n: number) => `${n}枚の日付をこの位置にそろえました。`,

  openLabel: (name: string) => `${name}を開いて日付の位置や写真の向きを変える`,
  dateLabel: (name: string) => `${name}の日付`,
  removeLabel: (name: string) => `${name}を外す`,
  copyLabel: (name: string) => `${name}をコピー`,
  copyDateLabel: (name: string) => `${name}の日付だけコピー`,
  moreLabel: (name: string) => `${name}のメニュー`,
  edit: "調整",
  adjust: "位置・向きを変える",
  remove: "写真を外す",
  count: (n: number) => `${n}枚`,
  removed: (n: number) => `${n}枚を外しました。`,
  noDate: "撮影日なし・更新日を使用",
  copy: "写真をコピー",

  camera: "カメラ",
  size: "サイズ",
  sizeValue: (w: number, h: number) => {
    const mp = Math.round((w * h) / 1e4);
    return `${w} × ${h}${mp ? `（約${mp}万画素）` : ""}`;
  },
  format: "形式",
  fileSize: "容量",
  quality: "画質",
  qualityValue: (q: number) => `約${q}（推定）`,
  shotAt: "撮影日時",
  // dt は EXIF の日時を「年・月・日・時・分」に分けたもの（添字は1から）
  shotValue: (dt: string[]) =>
    `${dt[1]}年${+dt[2]}月${+dt[3]}日 ${dt[4]}:${dt[5]}`,

  stop: "中止する",
  saveAll: (n: number) => `${n}枚をまとめて保存`,
  save: "保存する",
  loading: "読み込んでいます",
  loadingN: (n: number, total: number) => `読み込んでいます ${n} / ${total}枚`,
  heicSkipped: (n: number) =>
    `HEICの写真${n}枚は読み込めません。JPEGに変換してからドロップしてください。`,
  otherSkipped: (n: number) =>
    `動画など、対応していないファイル${n}件は除きました。`,
  noneFound: "JPEG・PNG・WebPの写真が見つかりませんでした。",
  noFiles:
    "写真のファイルを受け取れませんでした。パソコンに保存してからドロップしてください。",
  folderFailed:
    "フォルダを読み取れませんでした。中の写真を選んでドロップしてください。",
  folderEmpty: "フォルダの中に写真がありませんでした。",
  preparing: "保存の準備をしています",
  stamping: (n: number, total: number) => `日付を入れています ${n} / ${total}枚`,
  stopping: "中止しています",
  exported: (n: number, size: string) => `${n}枚を書き出しました（${size}）。`,
  notIncluded: "次の写真は入っていません。",
  stopped: "中止しました。",
  saveNoneCopy:
    "この画面ではファイルに保存できません。写真のメニューの「写真をコピー」を使うか、claude.aiにログインしたブラウザで開き直してください。",
  saveNone:
    "この画面では保存できません。claude.aiにログインしたブラウザで開き直してください。",
  declined: "保存を取り消しました。",
  rateLimited:
    "保存が続いたため受け付けられませんでした。少し待ってから、もう一度保存してください。",
  tooLarge: "ファイルが大きすぎて保存できません。枚数を減らしてください。",
  saveOther: "この画面では保存できません。パソコンのブラウザで開いてください。",
  saveFailed: "保存できませんでした",

  fileError: (name: string, msg: string) => `${name}：${msg}。`,
  sentence: (msg: string) => `${msg}。`,
  endRe: /。$/,
};

const photos = (n: number) => (n === 1 ? "1 photo" : `${n} photos`);

const en: typeof ja = {
  lang: "en",
  title: "Date Stamp: add a film camera date stamp to photos",
  description:
    "Add a film-camera-style date stamp to your photos. Drop photos, folders, or ZIP files, and each photo gets the date it was taken. One save writes them all.",
  search:
    "A tool that adds a film-camera-style date stamp to photos. Drop photos, folders, or ZIP files, and each photo gets the date it was taken. One save writes them all. You can paste a copied photo, and copy a stamped photo to the clipboard. You can also copy only the date stamp as an image with a transparent background, and paste it into a tool such as Canva. The date stamp comes in five styles, each shown as a small sample: orange segment, red segment, orange thin segment, orange dot, and yellow dot. The tool keeps the pixel dimensions and the metadata, such as EXIF. The browser stores the photos you load, so they remain after a reload. Open a photo to move its date stamp by dragging it or with the arrow buttons, or to a corner in one step. Each photo shows its camera model, image size, and quality. Photos are listed on the left, with the stamp settings and the save button on the right. date stamp, film camera, batch, EXIF, clipboard, copy, paste.",
  path: "/date-stamp/en/",
  otherPath: "/date-stamp/",
  otherLang: "ja",
  otherLabel: "日本語",
  homePath: "/en/",
  homeLabel: "All tools",

  h1: "Date Stamp",
  add: "Add photos",
  demoAlt: "Sample photo with an orange date stamp in the bottom-right corner",
  heading: "Drop your photos here",
  headingTouch: "Choose photos to stamp the date",
  leadTouch: "Choose any number of photos. Each photo gets the date it was taken.",
  dropHere: "Drop to add photos",
  lead: "Drop any number of photos, or whole folders. Each photo gets the date it was taken.",
  pick: "Choose photos",
  zipNote:
    "You can drop the ZIP file that Google Photos gives you when you download several photos at once. To paste a copied photo, press Ctrl+V (⌘+V on Mac).",
  privacyNote:
    "Your photos are processed in this browser and are never uploaded. This browser stores the photos you load, so they are still here the next time you open this page. To remove them, use the “…” menu under a photo or “Remove all”.",
  gridLabel: "Photos with the date stamp",
  clearAll: "Remove all",
  undo: "Undo",
  panelLabel: "Stamp settings and save",
  progressLabel: "Progress",
  viewLabel: "Date stamp position and photo rotation",
  prev: "Previous",
  next: "Next",
  close: "Close",
  toTopLeft: "Move to the top-left corner",
  up: "Move up",
  toTopRight: "Move to the top-right corner",
  left: "Move left",
  right: "Move right",
  toBottomLeft: "Move to the bottom-left corner",
  down: "Move down",
  toBottomRight: "Move to the bottom-right corner",
  dragHint: "You can also drag the date stamp.",
  useForAll: "Use this position for all photos",
  resetPos: "Reset position",
  turnRight: "Rotate photo right",
  fmtLabel: "Date format",
  styleLabel: "Date stamp style and color",
  freeHeading: "Copy only a date stamp as an image",
  freeLabel: "Date for the stamp",
  copyDateOnly: "Copy date only",

  presets: {
    "seg-orange": "Orange segment",
    "seg-red": "Red segment",
    "thin-orange": "Orange thin segment",
    "dot-orange": "Orange dot",
    "dot-yellow": "Yellow dot",
  },

  aboutHeading: "Measured from real film photos",
  aboutBody: `<p>The date stamp that this tool draws was fitted to measurements of 14 date stamps printed by film cameras. Compared side by side with all 14, the color match averaged 93% (range 85–98%, n = 14).</p>
<ul class="stats">
<li><span>Real photos measured</span><b>14</b></li>
<li><span>Camera models</span><b>5<small>or more</small></b></li>
<li><span>Dot colors tried</span><b>75</b></li>
<li><span>Mean color match</span><b>93%</b><em>85–98% by photo</em></li>
</ul>
<h3>Methods</h3>
<p>The sample is 14 film photos published on Flickr, taken with at least 5 camera models. Their date stamps fall into 5 kinds: orange and red 7-segment digits, thin orange 7-segment digits, and orange and yellow dot digits. We cut the date stamp out of each photo, and measured the digit height, the stroke width, the digit width, and the core and rim colors.</p>
<p>For each photo, we drew the same date with this tool, at the same digit height, over a flat background with the color and grain of the background of the real stamp. The color match compares the core and rim colors on 256 levels each of red, green, and blue: a mean difference of 0 is 100%, and 255 is 0%.</p>
<h3>Results</h3>
<p>Figures 1–5 show all 14 comparisons. The real stamp is on the left, and this tool is on the right. The number next to each photographer is the color match for that photo.</p>
<figure><div class="cols"><span>Real</span><span>This tool</span></div><img src="/date-stamp/compare-seg-orange.webp" alt="Orange segment compared. Real stamps on the left, this tool on the right" width="888" height="325" loading="lazy"><figcaption><b>Figure 1. Orange segment</b> Real photos, from the top: <a href="https://www.flickr.com/photos/beccatheswimmer/25919108412/" target="_blank" rel="noopener">beccachairin</a> <span class="score">94%</span>, <a href="https://www.flickr.com/photos/90524886@N00/34355076422/" target="_blank" rel="noopener">Mindori Photographic</a> <span class="score">97%</span></figcaption></figure>
<figure><div class="cols"><span>Real</span><span>This tool</span></div><img src="/date-stamp/compare-seg-red.webp" alt="Red segment compared. Real stamps on the left, this tool on the right" width="888" height="568" loading="lazy"><figcaption><b>Figure 2. Red segment</b> Real photos, from the top: <a href="https://www.flickr.com/photos/90524886@N00/26839163982/" target="_blank" rel="noopener">Mindori Photographic</a> <span class="score">98%</span>, <a href="https://www.flickr.com/photos/90524886@N00/26899560156/" target="_blank" rel="noopener">Mindori Photographic</a> <span class="score">96%</span>, <a href="https://www.flickr.com/photos/andyb/53716070863/" target="_blank" rel="noopener">helloandyhihi</a> <span class="score">94%</span>, <a href="https://www.flickr.com/photos/195367010@N08/55709531202/" target="_blank" rel="noopener">somogyi.laszlo</a> <span class="score">91%</span></figcaption></figure>
<figure><div class="cols"><span>Real</span><span>This tool</span></div><img src="/date-stamp/compare-thin-orange.webp" alt="Orange thin segment compared. Real stamps on the left, this tool on the right" width="888" height="398" loading="lazy"><figcaption><b>Figure 3. Orange thin segment</b> Real photos, from the top: <a href="https://www.flickr.com/photos/beccatheswimmer/23601756320/" target="_blank" rel="noopener">beccachairin</a> <span class="score">89%</span>, <a href="https://www.flickr.com/photos/beccatheswimmer/23269280884/" target="_blank" rel="noopener">beccachairin</a> <span class="score">88%</span>, <a href="https://www.flickr.com/photos/agdemesa/9704028339/" target="_blank" rel="noopener">agdemesaphoto</a> <span class="score">95%</span> (CC BY-NC-ND 2.0)</figcaption></figure>
<figure><div class="cols"><span>Real</span><span>This tool</span></div><img src="/date-stamp/compare-dot-orange.webp" alt="Orange dot compared. Real stamps on the left, this tool on the right" width="888" height="577" loading="lazy"><figcaption><b>Figure 4. Orange dot</b> Real photos, from the top: <a href="https://www.flickr.com/photos/153721585@N08/27046217219/" target="_blank" rel="noopener">acxmcc</a> <span class="score">96%</span>, <a href="https://www.flickr.com/photos/153721585@N08/38791407742/" target="_blank" rel="noopener">acxmcc</a> <span class="score">85%</span>, <a href="https://www.flickr.com/photos/148736043@N05/33130895410/" target="_blank" rel="noopener">hashbrownbby</a> <span class="score">93%</span>, <a href="https://www.flickr.com/photos/charleylhasa/5715923037/" target="_blank" rel="noopener">Charley Lhasa</a> <span class="score">88%</span> (CC BY-NC-SA 2.0)</figcaption></figure>
<figure><div class="cols"><span>Real</span><span>This tool</span></div><img src="/date-stamp/compare-dot-yellow.webp" alt="Yellow dot compared. Real stamps on the left, this tool on the right" width="888" height="105" loading="lazy"><figcaption><b>Figure 5. Yellow dot</b> Real photo: <a href="https://www.flickr.com/photos/redspotted/47403781521/" target="_blank" rel="noopener">redspotted</a> <span class="score">95%</span></figcaption></figure>
<p>Only the date stamp of each real photo is quoted, for comparison. Each photo belongs to its photographer.</p>
<p>Table 1 gives the shape measurements. Every value of this tool is within the range of the real stamps.</p>
<table>
<caption>Table 1. Shape</caption>
<tr><th scope="col">Item</th><th scope="col">Real photos</th><th scope="col">This tool</th></tr>
<tr><th scope="row">Digit height, as a share of the photo's short side</th><td>2.5–5%</td><td>3.5%</td></tr>
<tr><th scope="row">Stroke width of 7-segment digits, as a share of the digit height</th><td>9–21%</td><td>10.5% (9% for orange thin segment)</td></tr>
<tr><th scope="row">Width of dot digits, as a share of the digit height</th><td>About 48–71%</td><td>57% (71% for yellow dot)</td></tr>
<tr><th scope="row">Distance from one orange dot digit to the next, as a share of the digit height</th><td>64–80%</td><td>72%</td></tr>
<tr><th scope="row">Width of one orange dot, as a share of the digit height</th><td>9.8–12.2%</td><td>11.8–12.1%</td></tr>
<tr><th scope="row">Width of the blurred edge of one orange dot, at a digit height of about 30 px</th><td>1.30–1.61 px</td><td>1.32–1.52 px</td></tr>
</table>
<p>Table 2 gives the color match by style. The means are 91–96%, and the lowest photo is 85%.</p>
<table>
<caption>Table 2. Color match</caption>
<tr><th scope="col">Style</th><th scope="col">Real photos</th><th scope="col">Mean match</th><th scope="col">Range by photo</th></tr>
<tr><th scope="row">Orange segment</th><td>2</td><td>96%</td><td>94–97%</td></tr>
<tr><th scope="row">Red segment</th><td>4</td><td>94%</td><td>91–98%</td></tr>
<tr><th scope="row">Orange thin segment</th><td>3</td><td>91%</td><td>88–95%</td></tr>
<tr><th scope="row">Orange dot</th><td>4</td><td>91%</td><td>85–96%</td></tr>
<tr><th scope="row">Yellow dot</th><td>1</td><td>95%</td><td>—</td></tr>
</table>
<h3>Limitations</h3>
<p>The color match covers color only. It does not cover differences in shape, such as the stroke width or the spacing of the digits. Two unrelated colors still score above 0%, so the values run high.</p>
<p>The real stamps vary too. The four real orange dot stamps differ from each other by up to 96 levels in the core. One setting therefore cannot match every real stamp.</p>
<p>The yellow dot has one real photo. Whether the result holds for other cameras was not checked.</p>
<h3>Styles</h3>
<dl>
<dt>Orange segment</dt><dd>An orange 7-segment display.</dd>
<dt>Red segment</dt><dd>A red 7-segment display.</dd>
<dt>Orange thin segment</dt><dd>An orange 7-segment display with thin strokes.</dd>
<dt>Orange dot</dt><dd>An orange display that builds digits from dots.</dd>
<dt>Yellow dot</dt><dd>A display that builds digits from yellow dots.</dd>
</dl>`,

  jpegBroken: "This page could not read the JPEG structure",
  noteAux: "Extra images, such as the one for HDR display, are not kept.",
  noteRgb: "The photo is saved as RGB.",
  note16: "16-bit images are saved as 8-bit.",
  noteAnim: "Only the first frame of an animation is saved.",
  animWebp: "Animated WebP is not supported",
  heic: "HEIC and similar formats are not supported. Export the photo as JPEG, then choose it again",
  notImage: "Choose a JPEG, PNG, or WebP image",
  cantLoad: "This page could not load this photo. Save it in another format and try again",
  tooBig: "The image is too large for this browser to process",
  cantExport: "This page could not export the image",
  noWebp: "This browser cannot export WebP. Open this page in Chrome or Firefox",
  cantShow: "This page could not display the image",
  zipTooBig:
    "The photos total more than 4 GB, so they cannot go into one ZIP file. Choose fewer photos",
  zipBroken: "This page could not read the ZIP file",
  zipHuge: "The ZIP file is too large. Download the photos in smaller groups",
  zipMethod: "This compression method is not supported",

  copying: "Copying…",
  stampCopied:
    "Copied the date stamp. Press Ctrl+V (⌘+V on Mac) where you want to paste it.",
  copied: "Copied. Press Ctrl+V (⌘+V on Mac) where you want to paste it.",
  clipDenied:
    "The copy failed because this page is not allowed to use the clipboard.",
  clipFailed: "This browser could not copy the image.",
  rightClick:
    " Right-click the photo and choose “Copy image” to copy it at the size shown on screen, which is smaller than the original.",
  willVanish: "Some photos will be gone after you reload the page.",
  aligned: (n) => `Moved the date stamp to this position on all ${photos(n)}.`,

  openLabel: (name) => `Open ${name} to move the date stamp or rotate the photo`,
  dateLabel: (name) => `Date for ${name}`,
  removeLabel: (name) => `Remove ${name}`,
  copyLabel: (name) => `Copy ${name}`,
  copyDateLabel: (name) => `Copy only the date stamp of ${name}`,
  moreLabel: (name) => `Menu for ${name}`,
  edit: "Adjust",
  adjust: "Move or rotate",
  remove: "Remove photo",
  count: (n) => photos(n),
  removed: (n) => `Removed ${photos(n)}.`,
  noDate: "No capture date, using file date",
  copy: "Copy photo",

  camera: "Camera",
  size: "Size",
  sizeValue: (w, h) => {
    const mp = (w * h) / 1e6;
    return `${w} × ${h}${mp >= 0.05 ? ` (about ${mp.toFixed(1)} MP)` : ""}`;
  },
  format: "Format",
  fileSize: "File size",
  quality: "Quality",
  qualityValue: (q) => `about ${q} (estimated)`,
  shotAt: "Taken",
  shotValue: (dt) =>
    `${new Date(+dt[1], +dt[2] - 1, +dt[3]).toLocaleDateString("en", { dateStyle: "long" })} ${dt[4]}:${dt[5]}`,

  stop: "Stop",
  saveAll: (n) => `Save all ${photos(n)}`,
  save: "Save",
  loading: "Loading…",
  loadingN: (n, total) => `Loading… ${n} / ${total}`,
  heicSkipped: (n) =>
    n === 1
      ? "1 HEIC photo could not be loaded. Convert it to JPEG, then drop it again."
      : `${n} HEIC photos could not be loaded. Convert them to JPEG, then drop them again.`,
  otherSkipped: (n) =>
    `Skipped ${n === 1 ? "1 file" : `${n} files`} in a format this tool cannot read, such as video.`,
  noneFound: "No JPEG, PNG, or WebP photos were found.",
  noFiles:
    "This page could not receive the photo files. Save the photos to your computer, then drop them here.",
  folderFailed:
    "This page could not read the folder. Select the photos inside it and drop them here.",
  folderEmpty: "The folder has no photos.",
  preparing: "Getting ready to save…",
  stamping: (n, total) => `Adding the date stamp… ${n} / ${total}`,
  stopping: "Stopping…",
  exported: (n, size) => `Exported ${photos(n)} (${size}).`,
  notIncluded: "These photos are not included:",
  stopped: "Stopped.",
  saveNoneCopy:
    "This screen cannot save files. Use “Copy photo” in the photo’s menu, or open this page again in a browser where you are signed in to claude.ai.",
  saveNone:
    "This screen cannot save files. Open this page again in a browser where you are signed in to claude.ai.",
  declined: "Canceled the save.",
  rateLimited:
    "Too many saves in a row, so this one was refused. Wait a moment, then save again.",
  tooLarge: "The file is too large to save. Choose fewer photos.",
  saveOther:
    "This screen cannot save files. Open this page in a browser on a computer.",
  saveFailed: "This page could not save the file",

  fileError: (name, msg) => `${name}: ${msg}.`,
  sentence: (msg) => `${msg}.`,
  endRe: /\.$/,
};

export const messages = { ja, en };
