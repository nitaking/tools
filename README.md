# tools

A collection of small tools that run entirely in the browser, published at <https://tools.nitaking.dev/>.

Each tool is a single self-contained HTML file. There is no build step.

## Tools

### Date Print (日付プリント)

<https://tools.nitaking.dev/date-print/>

Adds a film-camera-style date stamp to photos. The interface is in Japanese.

- Supports JPEG, PNG, and WebP. Drag and drop any number of photos, folders, or ZIP files.
- Reads the capture date recorded in each photo and uses it as the stamp. You can change the date for each photo.
- Keeps the original pixel dimensions and metadata (EXIF, GPS, XMP, ICC profile) when saving.
- Copies the stamped photo, or just the date stamp as a transparent PNG, to the clipboard.
- Photos are processed in the browser only and are never uploaded.

## Structure

```
site/
  _headers            Response headers (Content-Security-Policy, etc.)
  _redirects          Redirects / to /date-print/
  date-print/
    index.html        The Date Print tool
wrangler.jsonc        Cloudflare Workers configuration
```

## Run locally

Open `site/date-print/index.html` directly in a browser.

## Deploy

The site is served as static assets on Cloudflare Workers.

```sh
npx wrangler deploy
```

## Analytics

Page views are measured with Cloudflare Web Analytics. No cookies are used.
