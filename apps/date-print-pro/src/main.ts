import {
  COLORS,
  FORMATS,
  STYLES,
  StampError,
  dateOrder,
  drawStamp,
  fitSize,
  formatDate,
  openImage,
  stampFile,
  stampRect,
  type DateFormat,
  type Look,
  type OpenedImage,
  type StampColor,
  type StampStyle,
} from "@tools/date-stamp";
import { ZipTooBigError, makeZip } from "@tools/zip";
import { messages } from "./messages";

const LANG = document.documentElement.lang === "en" ? "en" : "ja";
const MSG = messages[LANG];
const ORDER = LANG === "en" ? dateOrder(navigator.language) : "ymd";
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const input = (id: string) => $<HTMLInputElement>(id);

interface Photo {
  file: File;
  im: Pick<OpenedImage, "mime" | "notes" | "exif">;
  // "2026-08-15T14:30" の形
  date: string;
  noDate: boolean;
  // 見た目の向きでの幅と高さ
  w: number;
  h: number;
  row: HTMLLIElement;
  check: HTMLInputElement;
}

/* ---------- 設定（プリセットに入る値） ---------- */
// 割合は画面に出す % の値で持つ
const DEFAULTS = {
  format: "ymd" as DateFormat,
  style: "seg" as StampStyle,
  color: "orange" as StampColor,
  size: 4,
  edge: 6,
  x: 100,
  y: 100,
  glow: 100,
  keepQuality: true,
  quality: 92,
  keepSize: true,
  longEdge: 2048,
  dropGps: false,
};
type Settings = typeof DEFAULTS;
const NUMBERS = ["size", "edge", "x", "y", "glow", "quality", "longEdge"] as const;
const CHECKS = ["keepQuality", "keepSize", "dropGps"] as const;
let set: Settings = { ...DEFAULTS };

const look = (): Look => ({
  size: set.size / 100,
  edge: set.edge / 100,
  color: set.color,
  glow: set.glow / 100,
});
const pos = () => ({ x: set.x / 100, y: set.y / 100 });
const longEdge = () => (set.keepSize ? undefined : set.longEdge);
const textOf = (p: Photo) => formatDate(p.date, set.format, ORDER);

const photos: Photo[] = [];
let current: Photo | undefined,
  bitmap: ImageBitmap | undefined,
  busy = false;
const checked = () => photos.filter((p) => p.check.checked);
const say = (text: string) => ($("msg").textContent = text);
const errorText = (e: unknown) =>
  e instanceof StampError
    ? MSG[e.code]
    : e instanceof ZipTooBigError
      ? MSG.zipTooBig
      : MSG.cantLoad;

/* ---------- プレビュー ---------- */
const view = $<HTMLCanvasElement>("view");
let actual = false,
  // 等倍の時に画面の中央に来る点。書き出す画像の画素で数える
  cx = 0,
  cy = 0,
  frame = 0;

function draw() {
  frame = 0;
  if (!current || !bitmap) return;
  const dpr = devicePixelRatio || 1,
    W = Math.max(1, Math.round(view.clientWidth * dpr)),
    H = Math.max(1, Math.round(view.clientHeight * dpr)),
    { w, h } = current,
    [ow, oh] = fitSize(w, h, longEdge());
  view.width = W;
  view.height = H;
  let k = Math.min(W / w, H / h),
    ox = (W - w * k) / 2,
    oy = (H - h * k) / 2;
  if (actual) {
    // 書き出す画像の1画素を、画面の1画素に合わせる
    k = ow / w;
    cx = ow <= W ? ow / 2 : Math.min(ow - W / 2, Math.max(W / 2, cx));
    cy = oh <= H ? oh / 2 : Math.min(oh - H / 2, Math.max(H / 2, cy));
    ox = Math.round(W / 2 - cx);
    oy = Math.round(H / 2 - cy);
  }
  const g = view.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.setTransform(k, 0, 0, k, ox, oy);
  g.drawImage(bitmap, 0, 0, w, h);
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  drawStamp(g, w, h, textOf(current), set.style, pos(), look());
  const camera = current.im.exif.camera;
  $("info").textContent = [
    `${w} × ${h}${ow === w ? "" : ` → ${ow} × ${oh}`} px`,
    camera,
    current.noDate ? MSG.noDate : "",
    ...current.im.notes.map((n) => MSG[n]),
  ]
    .filter(Boolean)
    .join("　");
}
const redraw = () => {
  frame ||= requestAnimationFrame(draw);
};
new ResizeObserver(redraw).observe(view);

// 等倍の表示を日付の所から始める
function centerOnStamp() {
  if (!current) return;
  const { w, h } = current,
    k = fitSize(w, h, longEdge())[0] / w,
    r = stampRect(w, h, textOf(current), set.style, pos(), look());
  cx = (r.x + (r.tw * r.px) / 2) * k;
  cy = (r.y + r.px / 2) * k;
}
$("zoom").addEventListener("change", (e) => {
  actual = (e.target as HTMLInputElement).value === "actual";
  view.classList.toggle("actual", actual);
  if (actual) centerOnStamp();
  redraw();
});
view.addEventListener("pointerdown", (e) => {
  if (actual) view.setPointerCapture(e.pointerId);
});
view.addEventListener("pointermove", (e) => {
  if (!actual || !view.hasPointerCapture(e.pointerId)) return;
  const dpr = devicePixelRatio || 1;
  cx -= e.movementX * dpr;
  cy -= e.movementY * dpr;
  redraw();
});

async function show(p: Photo | undefined) {
  current = p;
  bitmap?.close();
  bitmap = undefined;
  for (const q of photos)
    q.row.querySelector("button")!.setAttribute("aria-current", String(q === p));
  $("empty").hidden = !!p;
  $("stage").hidden = $("bar").hidden = !p;
  input("date").disabled = !p;
  input("date").value = p?.date ?? "";
  if (!p) return;
  try {
    const b = await createImageBitmap(p.file);
    // 読んでいる間に別の写真へ移っていたら捨てる
    if (current !== p) return b.close();
    bitmap = b;
    if (actual) centerOnStamp();
    redraw();
  } catch {
    if (current === p) say(MSG.error(p.file.name, MSG.cantLoad));
  }
}

/* ---------- 写真の一覧 ---------- */
function update() {
  const n = checked().length;
  $("save").textContent = MSG.save(n);
  input("save").disabled = input("shift").disabled = input("remove").disabled =
    busy || !n;
  input("all").disabled = busy || n === photos.length;
  input("none").disabled = busy || !n;
  input("add").disabled = input("pick").disabled = busy;
}

const two = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) =>
  `${String(d.getFullYear()).padStart(4, "0")}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;

async function load(file: File): Promise<Photo> {
  const { mime, notes, exif } = await openImage(file);
  let b: ImageBitmap;
  try {
    b = await createImageBitmap(file);
  } catch {
    throw new StampError("cantLoad");
  }
  const { width: w, height: h } = b,
    k = Math.min(1, 360 / Math.max(w, h)),
    c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(b, 0, 0, c.width, c.height);
  b.close();

  const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(exif.date || ""),
    noDate = !m || !+m[1],
    row = document.createElement("li"),
    open = document.createElement("button"),
    name = document.createElement("span"),
    check = document.createElement("input");
  name.textContent = open.title = file.name;
  open.type = "button";
  open.append(c, name);
  check.type = "checkbox";
  check.checked = true;
  check.ariaLabel = MSG.select(file.name);
  row.append(open, check);
  const p: Photo = {
    file,
    im: { mime, notes, exif },
    date:
      noDate || !m
        ? stamp(new Date(file.lastModified))
        : `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`,
    noDate,
    w,
    h,
    row,
    check,
  };
  open.onclick = () => void show(p);
  check.onchange = update;
  return p;
}

async function addFiles(files: File[]) {
  if (busy || !files.length) return;
  busy = true;
  update();
  const errors: string[] = [];
  for (const [i, file] of files.entries()) {
    say(MSG.loading(i + 1, files.length));
    try {
      const p = await load(file);
      photos.push(p);
      $("list").append(p.row);
      if (!current) void show(p);
    } catch (e) {
      errors.push(MSG.error(file.name, errorText(e)));
    }
  }
  busy = false;
  say(errors.join("\n"));
  update();
}

input("file").onchange = () => {
  void addFiles([...(input("file").files ?? [])]);
  input("file").value = "";
};
$("add").onclick = $("pick").onclick = () => input("file").click();
$("all").onclick = $("none").onclick = (e) => {
  for (const p of photos) p.check.checked = e.currentTarget === $("all");
  update();
};
$("remove").onclick = () => {
  for (const p of checked()) {
    photos.splice(photos.indexOf(p), 1);
    p.row.remove();
  }
  if (current && !photos.includes(current)) void show(photos[0]);
  update();
};
const main = document.querySelector("main")!;
addEventListener("dragover", (e) => {
  e.preventDefault();
  main.classList.add("over");
});
addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) main.classList.remove("over");
});
addEventListener("drop", (e) => {
  e.preventDefault();
  main.classList.remove("over");
  void addFiles([...(e.dataTransfer?.files ?? [])]);
});

/* ---------- 日時 ---------- */
input("date").onchange = () => {
  if (!current) return;
  if (input("date").value) {
    current.date = input("date").value.slice(0, 16);
    current.noDate = false;
  } else input("date").value = current.date;
  redraw();
};
$("shift").onclick = () => {
  const min =
      (input("hours").valueAsNumber || 0) * 60 +
      (input("minutes").valueAsNumber || 0),
    list = checked();
  if (!min) return;
  for (const p of list) {
    // 夏時間の切り替わりで1時間ずれないよう、UTC として計算する
    const d = new Date(Date.parse(`${p.date}Z`) + min * 6e4);
    if (d.getUTCFullYear() > 0 && d.getUTCFullYear() < 10000)
      p.date = d.toISOString().slice(0, 16);
  }
  input("hours").value = input("minutes").value = "0";
  if (current) input("date").value = current.date;
  say(MSG.shifted(list.length));
  redraw();
};

/* ---------- 設定の欄 ---------- */
function choices(
  id: "style" | "color",
  values: readonly string[],
  labels: Record<string, string>,
) {
  for (const v of values) {
    const l = document.createElement("label"),
      r = document.createElement("input");
    r.type = "radio";
    r.name = id;
    r.value = v;
    l.append(r, labels[v]);
    $(id).append(l);
  }
  $(id).addEventListener("change", (e) =>
    change({ [id]: (e.target as HTMLInputElement).value }),
  );
}
const slider = (id: string) =>
  document.querySelector<HTMLInputElement>(`[data-for="${id}"]`);

// 設定の値を画面の欄に写す
function sync() {
  $<HTMLSelectElement>("format").value = set.format;
  for (const id of ["style", "color"] as const)
    for (const r of $(id).querySelectorAll("input")) r.checked = r.value === set[id];
  for (const id of NUMBERS) {
    // 入力の途中の欄は書き換えない
    if (document.activeElement !== input(id)) input(id).value = String(set[id]);
    const s = slider(id);
    if (s) s.value = String(set[id]);
  }
  for (const id of CHECKS) input(id).checked = set[id];
  $("qrow").hidden = set.keepQuality;
  $("lrow").hidden = set.keepSize;
}
function change(v: Partial<Settings>) {
  set = { ...set, ...v };
  $<HTMLSelectElement>("preset").value = "";
  input("pdel").disabled = true;
  sync();
  redraw();
}

for (const f of FORMATS)
  $<HTMLSelectElement>("format").add(
    new Option(formatDate("2026-08-15T14:30", f, ORDER), f),
  );
$("format").onchange = (e) =>
  change({ format: (e.target as HTMLSelectElement).value as DateFormat });
choices("style", STYLES, MSG.styles);
choices("color", COLORS, MSG.colors);
for (const id of NUMBERS) {
  const n = input(id),
    s = slider(id);
  n.oninput = () => {
    if (n.value && n.validity.valid) change({ [id]: n.valueAsNumber });
  };
  // 範囲の外や空のまま離れたら、近い値か元の値に直す
  n.onchange = () => {
    const v = n.valueAsNumber;
    if (!Number.isNaN(v)) change({ [id]: Math.min(+n.max, Math.max(+n.min, v)) });
    n.value = String(set[id]);
  };
  if (s) {
    s.min = n.min;
    s.max = n.max;
    s.step = n.step;
    s.oninput = () => change({ [id]: s.valueAsNumber });
  }
}
for (const id of CHECKS)
  input(id).onchange = () => change({ [id]: input(id).checked });

/* ---------- プリセット ---------- */
const KEY = "date-print-pro-presets";
let presets: Record<string, Settings> = {};
try {
  presets = JSON.parse(localStorage.getItem(KEY) || "{}");
} catch {
  /* 保存領域を使えない時は、プリセットなしで動かす */
}
function listPresets(name = "") {
  const s = $<HTMLSelectElement>("preset");
  s.replaceChildren(
    new Option(MSG.presetNone, ""),
    ...Object.keys(presets).map((n) => new Option(n, n)),
  );
  s.value = name;
  input("pdel").disabled = !name;
}
function storePresets() {
  try {
    localStorage.setItem(KEY, JSON.stringify(presets));
  } catch {
    say(MSG.presetFull);
  }
}
$("preset").onchange = () => {
  const name = $<HTMLSelectElement>("preset").value;
  if (!name) return listPresets();
  change({ ...DEFAULTS, ...presets[name] });
  listPresets(name);
};
$("psave").onclick = () => {
  const name = input("pname").value.trim();
  if (!name) return input("pname").focus();
  presets = { ...presets, [name]: set };
  storePresets();
  listPresets(name);
  input("pname").value = "";
};
$("pdel").onclick = () => {
  delete presets[$<HTMLSelectElement>("preset").value];
  storePresets();
  listPresets();
};

/* ---------- 書き出し ---------- */
function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
$("save").onclick = async () => {
  const list = checked(),
    opt = {
      look: look(),
      quality: set.keepQuality ? undefined : set.quality / 100,
      longEdge: longEdge(),
      dropGps: set.dropGps,
    },
    { style } = set,
    at = pos(),
    jobs = list.map((p) => ({ file: p.file, text: textOf(p) }));
  busy = true;
  update();
  const out: { name: string; blob: Blob; time: number }[] = [],
    used = new Set<string>(),
    errors: string[] = [];
  try {
    for (const [i, { file, text }] of jobs.entries()) {
      say(MSG.saving(i + 1, jobs.length));
      try {
        const blob = await stampFile(file, text, style, at, 0, opt),
          [, base, ext] = /^(.*?)(\.[^.]*)?$/s.exec(file.name)!;
        let name = `${base}-date${ext ?? ""}`;
        for (let n = 2; used.has(name.toLowerCase()); n++)
          name = `${base}-date-${n}${ext ?? ""}`;
        used.add(name.toLowerCase());
        out.push({ name, blob, time: file.lastModified });
      } catch (e) {
        errors.push(
          MSG.error(file.name, e instanceof StampError ? MSG[e.code] : MSG.cantExport),
        );
      }
    }
    if (out.length === 1) download(out[0].blob, out[0].name);
    else if (out.length) download(await makeZip(out), "date-print-pro.zip");
    if (out.length) errors.unshift(MSG.saved(out.length));
  } catch (e) {
    errors.push(e instanceof ZipTooBigError ? MSG.zipTooBig : MSG.cantExport);
  }
  busy = false;
  say(errors.join("\n"));
  update();
};

sync();
listPresets();
update();
