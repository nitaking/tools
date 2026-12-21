# tools

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/nitaking/tools/badge)](https://scorecard.dev/viewer/?uri=github.com/nitaking/tools)

A collection of small tools that run entirely in the browser, published at <https://tools.nitaking.dev/>.

The repository is a pnpm workspace monorepo. Each tool is an app under `apps/`, written in TypeScript and bundled with esbuild.

## Tools

| Tool | What it does | Open | Details |
|---|---|---|---|
| Date Stamp (フィルム日付) | Adds a film-camera-style date stamp to photos | [English](https://tools.nitaking.dev/date-stamp/en/), [Japanese](https://tools.nitaking.dev/date-stamp/) | [README](apps/date-stamp/README.md) |
| Date Stamp Editor (フィルム日付 Editor) | Adds the same stamp on a large preview where you drag it into place, with control over its look and the export | [English](https://tools.nitaking.dev/date-stamp-editor/en/), [Japanese](https://tools.nitaking.dev/date-stamp-editor/) | [README](apps/date-stamp-editor/README.md) |

## Structure

```
apps/
  home/               The list of tools at /
  date-stamp/
    README.md         What the tool does and how to use it
    index.html        The page template and its styles
    build.mjs         Bundles the script and writes one page for each language
    src/main.ts       The script
    src/messages.ts   The Japanese and English text
  date-stamp-editor/  Same layout as date-stamp
packages/
  date-stamp/         Shared code: reads the capture date, formats it, draws the stamp, and exports the photo
  zip/                Shared code: reads and writes ZIP files, and reads dropped folders
public/
  _headers            Response headers (Content-Security-Policy, etc.)
  home/               Screenshots shown in the list of tools
dist/                 Build output (not committed)
wrangler.jsonc        Cloudflare Workers configuration
```

Code shared between tools goes in `packages/`. `date-stamp` has no page elements and no styles, so each tool builds its own screen on top of it.

## Build

Node.js and pnpm versions are pinned in `mise.toml`.

```sh
mise install
pnpm install
pnpm run build
```

The build copies `public/` into `dist/` and writes each tool to `dist/<tool name>/`. The list of tools goes to `dist/index.html` and `dist/en/index.html`.

To add a tool to the list, edit `apps/home/index.html` and `apps/home/src/messages.ts`, and put a 1280×800 screenshot for each language in `public/home/`.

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

## Security checks

- [OpenSSF Scorecard](https://scorecard.dev/viewer/?uri=github.com/nitaking/tools) scores the repository's security practices every week and on each push to `main`.
- CodeQL scans the TypeScript code and the workflows on each push and pull request.
- Dependabot opens pull requests for updates to npm packages and GitHub Actions.

## License

Copyright (C) 2026 nitaking

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE).
