# tools

A collection of small tools that run entirely in the browser, published at <https://tools.nitaking.dev/>.

The repository is a pnpm workspace monorepo. Each tool is an app under `apps/`, written in TypeScript and bundled with esbuild.

## Tools

### Date Print (日付プリント)

- Japanese: <https://tools.nitaking.dev/date-print/>
- English: <https://tools.nitaking.dev/date-print/en/>

Adds a film-camera-style date stamp to photos.

- Supports JPEG, PNG, and WebP. Drag and drop any number of photos, folders, or ZIP files.
- Reads the capture date recorded in each photo and uses it as the stamp. You can change the date for each photo.
- Keeps the original pixel dimensions and metadata (EXIF, GPS, XMP, ICC profile) when saving.
- Moves the date stamp for each photo. Open a photo to move the stamp in fixed steps with the arrow buttons or arrow keys, or jump to a corner. You can apply the same position to all photos.
- Copies the stamped photo, or just the date stamp as a transparent PNG, to the clipboard.
- Keeps the loaded photos, dates, and stamp positions in the browser (IndexedDB), so they are still there after a reload. You can remove all of them with one button.
- Photos are processed and stored in the browser only and are never uploaded.
- The Japanese page writes the date as year, month, day. The English page follows the order of the browser's region, such as month, day, year in the United States.

## Structure

```
apps/
  date-print/
    index.html        The page template and its styles
    build.mjs         Bundles the script and writes one page for each language
    src/main.ts       The script
    src/messages.ts   The Japanese and English text
public/
  _headers            Response headers (Content-Security-Policy, etc.)
  _redirects          Redirects / to /date-print/
dist/                 Build output (not committed)
wrangler.jsonc        Cloudflare Workers configuration
```

Code shared between tools goes in `packages/`.

## Build

Node.js and pnpm versions are pinned in `mise.toml`.

```sh
mise install
pnpm install
pnpm run build
```

The build copies `public/` into `dist/` and writes each tool to `dist/<tool name>/`.

## Run locally

```sh
pnpm run build
pnpm exec wrangler dev
```

## Deploy

The site is served as static assets on Cloudflare Workers.

```sh
pnpm run deploy
```

## Analytics

Page views are measured with Cloudflare Web Analytics. No cookies are used.

## License

Copyright (C) 2026 nitaking

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE).
