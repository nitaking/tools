// index.html と about.html から言語ごとのページを作る
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { about, messages } from "./src/messages.ts";

for (const [file, set] of [
  ["index.html", messages],
  ["about.html", about],
]) {
  const html = await readFile(file, "utf8");
  for (const [lang, m] of Object.entries(set)) {
    const page = html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (typeof m[key] !== "string") throw Error(`${file} ${lang}.${key} is missing`);
      return m[key];
    });
    const dir = `../../dist${m.path}`;
    await mkdir(dir, { recursive: true });
    await writeFile(`${dir}index.html`, page);
  }
}
