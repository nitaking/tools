// スクリプトを1つにまとめ、index.html から言語ごとのページを作る
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { messages } from "./src/messages.ts";

const out = "../../dist/date-stamp-editor";

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  minify: true,
  target: "es2022",
  outfile: `${out}/main.js`,
});

const html = await readFile("index.html", "utf8");
for (const [lang, m] of Object.entries(messages)) {
  const page = html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (typeof m[key] !== "string") throw Error(`${lang}.${key} is missing`);
    return m[key];
  });
  const dir = `../../dist${m.path}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}index.html`, page);
}
