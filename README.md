# tools

ブラウザの中だけで動作する小さなツール集です。<https://tools.nitaking.dev/> で公開しています。

各ツールは単独で動作する1つの HTML ファイルで、ビルドは不要です。

## ツール

### 日付プリント

<https://tools.nitaking.dev/date-print/>

写真にフィルムカメラ風の日付を焼き込むツールです。

- JPEG・PNG・WebP に対応しています。写真、フォルダ、ZIP をまとめてドロップできます。
- 写真に記録された撮影日時を読み取り、日付として表示します。日付は写真ごとに変更できます。
- 画像サイズ（ピクセル数）と、EXIF・GPS・XMP・ICC プロファイルなどのメタ情報を保持したまま保存します。
- 日付入りの写真、または日付のスタンプだけ（背景が透明な PNG）をクリップボードにコピーできます。
- 写真はブラウザの中だけで処理し、外部に送信しません。

## 構成

```
site/
  _headers            応答ヘッダー（Content-Security-Policy など）
  _redirects          / から /date-print/ への転送
  date-print/
    index.html        日付プリント本体
wrangler.jsonc        Cloudflare Workers の設定
```

## ローカルで開く

`site/date-print/index.html` をブラウザで直接開くと動作します。

## デプロイ

Cloudflare Workers の静的アセットとして配信しています。

```sh
npx wrangler deploy
```

## アクセス解析

アクセス数の計測に Cloudflare Web Analytics を使用しています。クッキーは使用しません。
