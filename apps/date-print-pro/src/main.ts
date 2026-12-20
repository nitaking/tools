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
  // 最初から見せておく写真。一覧にも書き出しにも入らない
  sample: boolean;
  row: HTMLLIElement;
  check: HTMLInputElement;
}

/* ---------- 設定（プリセットに入る値） ---------- */
// 割合は画面に出す % の値で持つ
const DEFAULTS = {
  format: "ymd" as DateFormat,
  style: "seg" as StampStyle,
  color: "orange" as StampColor,
  size: 3.5,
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

// 写真の下に並べる見本。ほかの組み合わせは「詳細」で選べる
const LOOKS: [StampStyle, StampColor][] = [
  ["seg", "orange"],
  ["dot", "orange"],
  ["thin", "orange"],
  ["seg", "red"],
  ["dot", "yellow"],
  ["thin", "white"],
];

const photos: Photo[] = [];
let current: Photo | undefined,
  bitmap: ImageBitmap | undefined,
  busy = false;
const checked = () => photos.filter((p) => p.check.checked);
let sayTimer = 0;
// brief は、読み落としても困らない知らせ。数秒で消す
const say = (text: string, brief = false) => {
  clearTimeout(sayTimer);
  $("msg").textContent = text;
  if (brief) sayTimer = setTimeout(say, 4000, "");
};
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
  frame = 0,
  // 写真から画面への変換（画面の画素で数える）
  at = { k: 1, ox: 0, oy: 0 };
const box = $("box");
const rect = () =>
  stampRect(current!.w, current!.h, textOf(current!), set.style, pos(), look());

// 日付をつかむ枠を、いまの日付に重ねる
function placeBox() {
  const r = rect(),
    s = at.k / (devicePixelRatio || 1),
    ox = at.ox / (devicePixelRatio || 1),
    oy = at.oy / (devicePixelRatio || 1),
    gap = 8;
  box.hidden = r.px <= 0;
  box.style.left = `${ox + r.x * s - gap}px`;
  box.style.top = `${oy + r.y * s - gap}px`;
  box.style.width = `${r.tw * r.px * s + gap * 2}px`;
  box.style.height = `${r.px * s + gap * 2}px`;
}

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
  at = { k, ox, oy };
  const g = view.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.setTransform(k, 0, 0, k, ox, oy);
  g.drawImage(bitmap, 0, 0, w, h);
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  drawStamp(g, w, h, textOf(current), set.style, pos(), look());
  placeBox();
  const camera = current.im.exif.camera;
  $("info").textContent = $("info").title = [
    `${w} × ${h}${ow === w ? "" : ` → ${ow} × ${oh}`} px`,
    camera,
    current.noDate && !current.sample ? MSG.noDate : "",
    ...current.im.notes.map((n) => MSG[n]),
  ]
    .filter(Boolean)
    .join("　");
}
const redraw = () => {
  frame ||= requestAnimationFrame(draw);
  // 見本は、ドラッグが止まってから描き直す
  clearTimeout(looksTimer);
  looksTimer = setTimeout(drawLooks, 120);
};

// 等倍の表示を日付の所から始める
function centerOnStamp() {
  if (!current) return;
  const { w, h } = current,
    k = fitSize(w, h, longEdge())[0] / w,
    r = rect();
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

/* ---------- 日付を直接動かす ---------- */
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
// 日付の左上を写真の (x, y) に置く。余白より外へは出さない
function moveTo(x: number, y: number, size = set.size) {
  const p = current!,
    r = stampRect(p.w, p.h, textOf(p), set.style, pos(), { ...look(), size: size / 100 });
  change({
    size,
    x: r.fx > 0 ? clamp((x - r.m) / r.fx, 0, 1) * 100 : 100,
    y: r.fy > 0 ? clamp((y - r.m) / r.fy, 0, 1) * 100 : 100,
  });
}
// 角 (u, v) を引いた時に、向かいの角を止めたまま大きさを変える
function resize(size: number, u: number, v: number, from: ReturnType<typeof rect>) {
  const p = current!;
  // 写真の幅に収まる大きさまで
  size = clamp(size, 1, Math.min(10, ((p.w - from.m * 2) / (from.tw + 0.1) / Math.min(p.w, p.h)) * 100));
  const px = (Math.min(p.w, p.h) * size) / 100;
  moveTo(
    u ? from.x : from.x + from.tw * (from.px - px),
    v ? from.y : from.y + from.px - px,
    size,
  );
}
box.addEventListener("pointerdown", (e) => {
  if (!current || e.button) return;
  const from = rect(),
    size = (from.px / Math.min(current.w, current.h)) * 100,
    corner = (e.target as HTMLElement).dataset.c?.split(" ").map(Number),
    s = (devicePixelRatio || 1) / at.k,
    { clientX, clientY } = e;
  box.setPointerCapture(e.pointerId);
  box.classList.add("held");
  box.onpointermove = (m) => {
    const dx = (m.clientX - clientX) * s,
      dy = (m.clientY - clientY) * s;
    if (!corner) return moveTo(from.x + dx, from.y + dy);
    const [u, v] = corner,
      w = from.tw * from.px,
      // 対角線の向きに動いた分だけを大きさに使う
      grow =
        ((u ? dx : -dx) * w + (v ? dy : -dy) * from.px) /
        (w * w + from.px * from.px);
    resize(size * (1 + grow), u, v, from);
  };
});
box.addEventListener("lostpointercapture", () => {
  box.onpointermove = null;
  box.classList.remove("held");
});
box.addEventListener("keydown", (e) => {
  if (!current || e.ctrlKey || e.metaKey) return;
  const r = rect(),
    d = (Math.min(current.w, current.h) / 100) * (e.shiftKey ? 5 : 0.5),
    step = (
      { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] } as
        Record<string, number[]>
    )[e.key];
  if (step) moveTo(r.x + step[0], r.y + step[1]);
  else if (e.key === "+" || e.key === "=") resize(set.size + 0.1, 0, 0, r);
  else if (e.key === "-") resize(set.size - 0.1, 0, 0, r);
  else return;
  e.preventDefault();
});

/* ---------- 見た目の見本 ---------- */
// いまの写真の、日付のあたりを切り取って見せる
let looksTimer = 0;
function drawLooks() {
  if (!current || !bitmap) return;
  const { w, h } = current;
  for (const [i, [style, color]] of LOOKS.entries()) {
    const b = $("looks").children[i] as HTMLElement,
      c = b.firstChild as HTMLCanvasElement,
      g = c.getContext("2d")!,
      l = { ...look(), color },
      r = stampRect(w, h, textOf(current), style, pos(), l),
      k = Math.max((c.width * 0.8) / (r.tw * r.px), c.width / w, c.height / h),
      // 写真の外が見えない範囲で、日付を中央に置く
      x = clamp(r.x + (r.tw * r.px) / 2 - c.width / k / 2, 0, w - c.width / k),
      y = clamp(r.y + r.px / 2 - c.height / k / 2, 0, h - c.height / k);
    g.setTransform(k, 0, 0, k, -x * k, -y * k);
    g.imageSmoothingQuality = "high";
    g.drawImage(bitmap, 0, 0, w, h);
    drawStamp(g, w, h, textOf(current), style, pos(), l);
    b.ariaPressed = String(style === set.style && color === set.color);
  }
}
for (const [style, color] of LOOKS) {
  const b = document.createElement("button"),
    c = document.createElement("canvas");
  c.width = 256;
  c.height = 144;
  b.type = "button";
  b.title = b.ariaLabel = `${MSG.styles[style]} / ${MSG.colors[color]}`;
  b.append(c);
  b.onclick = () => change({ style, color });
  $("looks").append(b);
}

async function show(p: Photo | undefined) {
  current = p;
  bitmap?.close();
  bitmap = undefined;
  for (const q of photos)
    q.row.querySelector("button")!.setAttribute("aria-current", String(q === p));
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
    if (current === p && !p.sample) say(MSG.error(p.file.name, MSG.cantLoad));
  }
}

/* ---------- 写真の一覧 ---------- */
function update() {
  const n = checked().length,
    has = photos.length > 0;
  $("strip").hidden = $("save").hidden = !has;
  $("sample").hidden = $("pick").hidden = has;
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

async function load(file: File, sample = false): Promise<Photo> {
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
    check = document.createElement("input");
  open.title = open.ariaLabel = file.name;
  open.type = "button";
  open.append(c);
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
    sample,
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
      if (!current || current.sample) void show(p);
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
  if (current && !photos.includes(current)) void show(photos[0] ?? sample);
  update();
};
addEventListener("dragover", (e) => {
  e.preventDefault();
  document.body.classList.add("over");
});
addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) document.body.classList.remove("over");
});
addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("over");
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
  say(MSG.shifted(list.length), true);
  redraw();
};

/* ---------- 設定の欄 ---------- */
{
  for (const v of COLORS) {
    const l = document.createElement("label"),
      r = document.createElement("input");
    r.type = "radio";
    r.name = "color";
    r.value = v;
    l.append(r, MSG.colors[v]);
    $("color").append(l);
  }
  $("color").addEventListener("change", (e) =>
    change({ color: (e.target as HTMLInputElement).value as StampColor }),
  );
}
for (const v of STYLES)
  $<HTMLSelectElement>("style").add(new Option(MSG.styles[v], v));
$("style").onchange = (e) =>
  change({ style: (e.target as HTMLSelectElement).value as StampStyle });
const slider = (id: string) =>
  document.querySelector<HTMLInputElement>(`[data-for="${id}"]`);

// 設定の値を画面の欄に写す
function sync() {
  $<HTMLSelectElement>("format").value = set.format;
  $<HTMLSelectElement>("style").value = set.style;
  for (const r of $("color").querySelectorAll("input")) r.checked = r.value === set.color;
  for (const id of NUMBERS) {
    // 入力の途中の欄は書き換えない
    if (document.activeElement !== input(id))
      input(id).value = String(Math.round(set[id] * 10) / 10);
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
    where = pos(),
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
        const blob = await stampFile(file, text, style, where, 0, opt),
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
  say(errors.join("\n"), errors.join() === MSG.saved(jobs.length));
  update();
};

/* ---------- 詳細の欄 ---------- */
function details(open: boolean) {
  $("panel").hidden = !open;
  $("more").ariaExpanded = String(open);
  (open ? $("less") : $("more")).focus();
}
$("more").onclick = () => details(!!$("panel").hidden);
$("less").onclick = () => details(false);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("panel").hidden) details(false);
});

/* ---------- 最初に見せる写真 ---------- */
let sample: Photo | undefined;
async function showSample() {
  try {
    const res = await fetch("/date-print/demo.jpg");
    if (!res.ok) return;
    // 日付は今日にする
    sample = await load(new File([await res.blob()], "sample.jpg"), true);
    sample.date = stamp(new Date());
    if (!current) void show(sample);
  } catch {
    /* サンプルが出なくても、写真は追加できる */
  }
}

new ResizeObserver(redraw).observe(view);
sync();
listPresets();
update();
void showSample();
