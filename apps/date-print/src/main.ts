// @ts-nocheck -- the screen code was moved as-is from the inline script and is not typed yet
import {
  FORMATS,
  STYLES as STYLE_IDS,
  StampError,
  dateOrder,
  drawStamp as drawText,
  formatDate as formatText,
  normalizeStyle,
  openImage as openRaw,
  rotation,
  stampFile as stampFileText,
  stampOnly as stampOnlyText,
  stampPng as stampPngText,
  stampRect,
} from "@tools/date-stamp";
import { ZipTooBigError, makeZip as packZip } from "@tools/zip";
import { messages } from "./messages";

// 画面の言語は <html lang> で決まる（ビルドで言語ごとの HTML を作る）
const LANG = document.documentElement.lang === "en" ? "en" : "ja";
const MSG = messages[LANG];

/* ---------- 共通の日付スタンプ（packages/date-stamp）を、この画面の言語と日付の並びで使う ---------- */
// 共通側のエラーは code だけを持つので、ここで画面の言語の文にする
const localize = (p) =>
  p.catch((e) => {
    throw e instanceof StampError ? Error(MSG[e.code]) : e;
  });
const makeZip = (list) =>
  packZip(list).catch((e) => {
    throw e instanceof ZipTooBigError ? Error(MSG.zipTooBig) : e;
  });
// 字と色の組み合わせ。見本を描いたボタンで選ぶ
const PRESETS = [
  ["seg", "orange"],
  ["seg", "red"],
  ["thin", "orange"],
  ["dot", "orange"],
  ["dot", "yellow"],
];
const FMT = FORMATS;
// 年月日の並び。日本語の画面は年月日で固定し、英語の画面はブラウザの地域の並びに合わせる
const ORDER = LANG !== "en" ? "ymd" : dateOrder(navigator.language);
const formatDate = (v, f) => formatText(v, f, ORDER);
const openImage = (file) => localize(openRaw(file));
const stampFile = (file, date, fmt, style, color, pos, turn) =>
  localize(
    stampFileText(file, formatDate(date, fmt), style, pos, turn, {
      look: { color },
    }),
  );
const stampPng = (file, date, fmt, style, color, pos, turn) =>
  localize(
    stampPngText(file, formatDate(date, fmt), style, pos, turn, {
      look: { color },
    }),
  );
const stampOnly = (date, fmt, style, color) =>
  stampOnlyText(formatDate(date, fmt), style, { color });
const drawStamp = (g, w, h, date, fmt, style, color, pos) =>
  drawText(g, w, h, formatDate(date, fmt), style, pos, { color });
// 字と色の見本。暗い地の上に、写真と同じ描き方で描く。1 が続くと点の並びに見えるので、1 の無い日付にする
function drawSample(c, st, color, date = "1998-07-23T00:00", fmt = "ymd") {
  const g = c.getContext("2d"),
    s = formatDate(date, fmt),
    V = 1000,
    p = { x: 0.5, y: 0.5 },
    r = stampRect(V, V, s, st, p, { color }),
    k = Math.min((c.width * 0.92) / (r.tw * r.px), (c.height * 0.62) / r.px);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#0e0e0f";
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(
    k,
    0,
    0,
    k,
    c.width / 2 - k * (r.x + (r.tw * r.px) / 2),
    c.height / 2 - k * (r.y + r.px / 2),
  );
  drawText(g, V, V, s, st, p, { color });
}

const le32 = (u, p) =>
  (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0;

/* ---------- ZIPの読み込み ---------- */
async function readZip(file) {
  const tail = new Uint8Array(
    await file.slice(Math.max(0, file.size - 65557)).arrayBuffer(),
  );
  let e = tail.length - 22;
  while (e >= 0 && le32(tail, e) !== 0x06054b50) e--;
  if (e < 0) throw Error(MSG.zipBroken);
  const at = le32(tail, e + 16),
    len = le32(tail, e + 12);
  if (at === 0xffffffff)
    throw Error(MSG.zipHuge);
  const u = new Uint8Array(await file.slice(at, at + len).arrayBuffer()),
    u16 = (p) => u[p] | (u[p + 1] << 8),
    out = [];
  for (let p = 0; p + 46 <= u.length && le32(u, p) === 0x02014b50;) {
    const n = u16(p + 28),
      path = new TextDecoder().decode(u.subarray(p + 46, p + 46 + n)),
      name = path.split("/").pop();
    const method = u16(p + 10),
      size = le32(u, p + 20),
      head = le32(u, p + 42),
      t = u16(p + 12),
      d = u16(p + 14);
    p += 46 + n + u16(p + 30) + u16(p + 32);
    if (!name || name[0] === "." || path.startsWith("__MACOSX/"))
      continue;
    const time = +new Date(
      1980 + (d >> 9),
      ((d >> 5) & 15) - 1,
      d & 31,
      t >> 11,
      (t >> 5) & 63,
      (t & 31) * 2,
    );
    const f = {
      name,
      dir: path.slice(0, -name.length),
      async open() {
        const h = new Uint8Array(
            await file.slice(head, head + 30).arrayBuffer(),
          ),
          s = head + 30 + (h[26] | (h[27] << 8)) + (h[28] | (h[29] << 8));
        let b = file.slice(s, s + size);
        if (method === 8)
          b = await new Response(
            b
              .stream()
              .pipeThrough(new DecompressionStream("deflate-raw")),
          ).blob();
        else if (method) throw Error(MSG.zipMethod);
        return new File([b], name, { lastModified: time });
      },
    };
    out.push(f);
  }
  return out;
}
async function walk(e, out) {
  if (e.isFile) {
    const file = await new Promise((r, x) => e.file(r, x));
    out.push({
      name: file.name,
      dir: e.fullPath.slice(1, -e.name.length),
      open: async () => file,
    });
  } else {
    const rd = e.createReader();
    for (
      let b;
      (b = await new Promise((r, x) => rd.readEntries(r, x))).length;
    )
      for (const c of b) if (c.name[0] !== ".") await walk(c, out);
  }
}

/* ---------- 画面 ---------- */
{
  const $ = (i) => document.getElementById(i),
    KEY = "date-print-fmt",
    KEY2 = "date-print-style",
    KEY3 = "date-print-color";
  let fmt = "ymd",
    style = PRESETS[0][0],
    color = PRESETS[0][1],
    items = [],
    busy = "",
    stop = false,
    last = null,
    dl,
    asking = false,
    none = false;
  try {
    const v = localStorage.getItem(KEY);
    if (FMT.includes(v)) fmt = v;
    const u = localStorage.getItem(KEY2);
    if (STYLE_IDS.includes(u)) style = u;
    const k = localStorage.getItem(KEY3);
    if (PRESETS.some(([a, b]) => a === style && b === k)) color = k;
  } catch {}
  const canCopy = !!(navigator.clipboard?.write && window.ClipboardItem);
  const p2 = (n) => String(n).padStart(2, "0");
  const local = (t) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
  };
  const bytes = (n) =>
    n < 1e6
      ? `${Math.max(1, Math.round(n / 1e3))} KB`
      : `${(n / 1e6).toFixed(1)} MB`;
  // 下に出す知らせ。at は進み具合（0〜1）、undo は「元に戻す」の処理。done と undo の知らせは自動で消える
  let hideTm = 0;
  const say = (t, { at, undo, done } = {}) => {
    clearTimeout(hideTm);
    $("msg").textContent = t || "";
    $("bar").hidden = at == null;
    if (at != null) $("bar").value = at;
    $("undo").hidden = !undo;
    $("undo").onclick = undo || null;
    $("hide").hidden = !!busy;
    if (undo || done) hideTm = setTimeout(say, undo ? 1e4 : 6e3);
  };
  $("hide").onclick = () => say();
  const copyStamp = (date) => {
    let p;
    say(MSG.copying);
    try {
      p = navigator.clipboard.write([
        new ClipboardItem({ "image/png": stampOnly(date, fmt, style, color) }),
      ]);
    } catch (e) {
      p = Promise.reject(e);
    }
    p.then(
      () =>
        say(
          MSG.stampCopied,
          { done: true },
        ),
      (e) =>
        say(
          e?.name === "NotAllowedError"
            ? MSG.clipDenied
            : MSG.clipFailed,
        ),
    );
  };

  // 写真を入れる前に見せる見本
  const sample = new Image();
  sample.onload = () => {
    demo.w = sample.naturalWidth;
    demo.h = sample.naturalHeight;
    redraw();
  };
  sample.src = `/date-print/demo${["", 2, 3][Math.floor(Math.random() * 3)]}.jpg`;
  const demo = {
    pic: sample,
    w: 1500,
    h: 1000,
    date: local(Date.now()),
    canvas: $("demo"),
  };
  function paint(i, c = i.canvas) {
    if (!i.pic.width) return;
    const w = Math.min(
      i.pic.width,
      Math.round(
        (c.clientWidth || 300) * Math.min(2, devicePixelRatio || 1),
      ),
    );
    c.width = w;
    c.height = Math.max(1, Math.round((w * i.h) / i.w));
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(i.pic, 0, 0, c.width, c.height);
    drawStamp(g, c.width, c.height, i.date, fmt, style, color, i.pos);
  }
  // 位置を変える。右下はnull（初期位置）として持つ
  function setPos(i, p) {
    i.pos = p && (p.x < 1 || p.y < 1) ? { x: p.x, y: p.y } : null;
    if (i.vis) paint(i);
    if (i === cur) paint(i, vc);
    keep();
  }
  // 写真を右へ90度ずつ n 回まわす。画面用の縮小画像も回しておく
  function rotate(i, n) {
    const { pic } = i,
      odd = n % 2 === 1,
      c = document.createElement("canvas");
    c.width = odd ? pic.height : pic.width;
    c.height = odd ? pic.width : pic.height;
    const g = c.getContext("2d");
    g.setTransform(rotation(n, pic.width, pic.height));
    g.drawImage(pic, 0, 0);
    i.pic = c;
    i.turn = (i.turn + n) % 4;
    if (odd) [i.w, i.h] = [i.h, i.w];
  }

  /* 読み込んだ写真をこのブラウザ（IndexedDB）に残す。filesに元のファイル、stateに並び順・日付・位置・回転を入れる。
   使えない時や書き込めない時は、残さずに動く */
  const db = new Promise((r) => {
    try {
      const q = indexedDB.open("date-print", 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore("files");
        q.result.createObjectStore("state");
      };
      q.onsuccess = () => r(q.result);
      q.onerror = q.onblocked = () => r(null);
    } catch {
      r(null);
    }
  });
  const tx = async (st, f) => {
    const d = await db;
    if (d)
      return new Promise((ok, ng) => {
        try {
          const t = d.transaction(st, "readwrite");
          f(t.objectStore(st));
          t.oncomplete = () => ok();
          t.onerror = t.onabort = () => ng(t.error);
        } catch (e) {
          ng(e);
        }
      });
  };
  const get = async (st, k) => {
    const d = await db;
    if (d)
      return new Promise((r) => {
        try {
          const q = d.transaction(st).objectStore(st).get(k);
          q.onsuccess = () => r(q.result);
          q.onerror = () => r();
        } catch {
          r();
        }
      });
  };
  // 続けて変えた時は、最後の値だけ書く
  let tm = 0;
  function keep() {
    clearTimeout(tm);
    tm = setTimeout(
      () =>
        tx("state", (s) =>
          s.put(
            items.map((i) => ({
              id: i.id,
              date: i.date,
              pos: i.pos,
              turn: i.turn,
            })),
            "list",
          ),
        ).catch(() => {}),
      300,
    );
  }
  async function store(list) {
    let full = false;
    for (const i of list)
      try {
        await tx("files", (s) =>
          s.put({ file: i.file, dir: i.dir }, i.id),
        );
      } catch (e) {
        if (e?.name === "QuotaExceededError") full = true;
      }
    if (full) say(MSG.willVanish);
  }
  async function restore() {
    const out = [];
    for (const k of (await get("state", "list")) || []) {
      const f = await get("files", k.id);
      if (f?.file)
        out.push({
          name: f.file.name,
          dir: f.dir,
          open: async () => f.file,
          keep: k,
        });
    }
    if (out.length) add(out);
  }

  /* 1枚表示。日付の位置はここで動かす。
   刻みは短い辺の2%で、右下からの距離で数える。左端・上端は刻みに関係なく端で止まる */
  const V = $("view"),
    vc = $("vc");
  let cur = null,
    drag = null;
  const geo = (i) => {
    const s = formatDate(i.date, fmt),
      r =
        s &&
        stampRect(i.w, i.h, s, normalizeStyle(style), i.pos, { color });
    return (
      r && {
        ...r,
        st: Math.min(i.w, i.h) * 0.02,
        fx: Math.max(0, r.fx),
        fy: Math.max(0, r.fy),
        ox: i.w - r.m - r.tw * r.px - r.x,
        oy: i.h - r.m - r.px - r.y,
      }
    );
  };
  const place = (i, r, ox, oy) =>
    setPos(i, {
      x: r.fx ? 1 - ox / r.fx : 1,
      y: r.fy ? 1 - oy / r.fy : 1,
    });
  function step(i, dx, dy) {
    const r = geo(i);
    if (!r) return;
    const f = (o, d, len) => {
      const n = o / r.st;
      return Math.min(
        len,
        Math.max(
          0,
          d > 0
            ? (Math.floor(n + 1e-6) + 1) * r.st
            : d < 0
              ? (Math.ceil(n - 1e-6) - 1) * r.st
              : o,
        ),
      );
    };
    place(i, r, f(r.ox, -dx, r.fx), f(r.oy, -dy, r.fy));
  }
  const snap = (o, len, st) => {
    const g = Math.min(len, Math.max(0, Math.round(o / st) * st));
    return Math.abs(len - o) < Math.abs(g - o) ? len : g;
  };
  function fit() {
    if (!cur) return;
    const s = $("stage"),
      k = Math.min(s.clientWidth / cur.w, s.clientHeight / cur.h);
    vc.style.width = `${cur.w * k}px`;
    vc.style.height = `${cur.h * k}px`;
    paint(cur, vc);
  }
  function view(i) {
    const a = document.activeElement,
      n = items.indexOf(i),
      many = items.length > 1;
    cur = i;
    drag = null;
    $("vmsg").textContent = "";
    $("vno").textContent = many ? `${n + 1} / ${items.length}` : "";
    $("vprev").hidden = $("vnext").hidden = $("vall").hidden = !many;
    $("vprev").disabled = !n;
    $("vnext").disabled = n === items.length - 1;
    if (!V.open) V.showModal();
    else if (a?.disabled) $(n ? "vprev" : "vnext").focus();
    fit();
  }
  V.onclose = () => {
    const i = cur;
    cur = drag = null;
    i?.btn.focus();
  };
  $("vclose").onclick = () => V.close();
  $("vprev").onclick = () => {
    const n = items.indexOf(cur);
    if (n > 0) view(items[n - 1]);
  };
  $("vnext").onclick = () => {
    const n = items.indexOf(cur);
    if (n < items.length - 1) view(items[n + 1]);
  };
  $("vturn").onclick = () => {
    const i = cur;
    drag = null;
    rotate(i, 1);
    shape(i);
    i.sizeText.textContent = MSG.sizeValue(i.w, i.h);
    show();
    fit();
    keep();
  };
  $("vreset").onclick = () => setPos(cur, null);
  $("vall").onclick = () => {
    for (const o of items) if (o !== cur) setPos(o, cur.pos);
    $("vmsg").textContent =
      MSG.aligned(items.length);
  };
  $("pad").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b || !cur) return;
    const [a, c] = (b.dataset.step || b.dataset.to)
      .split(" ")
      .map(Number);
    b.dataset.step ? step(cur, a, c) : setPos(cur, { x: a, y: c });
  };
  V.onkeydown = (e) => {
    const d = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[e.key];
    if (!d || !cur) return;
    e.preventDefault();
    step(cur, ...d);
  };
  // 日付をつかんだ時だけドラッグする。動かした分を刻みに合わせる
  vc.onpointerdown = (e) => {
    if (e.button || !cur) return;
    const r = geo(cur);
    if (!r) return;
    const k = cur.w / vc.clientWidth,
      b = vc.getBoundingClientRect(),
      x = (e.clientX - b.left) * k,
      y = (e.clientY - b.top) * k,
      p = Math.max(r.px * 0.5, 16 * k);
    if (
      x < r.x - p ||
      x > r.x + r.tw * r.px + p ||
      y < r.y - p ||
      y > r.y + r.px + p
    )
      return;
    vc.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, k, r };
  };
  vc.onpointermove = (e) => {
    if (!drag) return;
    const { r, k } = drag,
      ox = snap(r.ox - (e.clientX - drag.x) * k, r.fx, r.st),
      oy = snap(r.oy - (e.clientY - drag.y) * k, r.fy, r.st),
      q = geo(cur);
    if (Math.abs(q.ox - ox) > 1e-6 || Math.abs(q.oy - oy) > 1e-6)
      place(cur, r, ox, oy);
  };
  vc.onpointerup = vc.onpointercancel = () => {
    drag = null;
  };
  new ResizeObserver(fit).observe($("stage"));
  // 見えている写真だけ描く
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        const i = e.target.item;
        i.vis = e.isIntersecting;
        if (i.vis) paint(i);
      }
    },
    { rootMargin: "300px" },
  );
  let raf = 0;
  const redraw = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (items.length)
        items.filter((i) => i.vis).forEach((i) => paint(i));
      else paint(demo);
    });
  };

  // 一覧の枠は4:3。それより縦長の写真は高さを枠に合わせる
  const shape = (i) => {
    i.canvas.style.aspectRatio = `${i.w}/${i.h}`;
    i.canvas.classList.toggle("tall", i.w / i.h < 4 / 3);
  };
  function tile(i) {
    const el = (t, p = {}) => Object.assign(document.createElement(t), p),
      d = el("div", { className: "row" }),
      menu = el("div", { className: "menu", popover: "auto" }),
      name = i.file.name;
    i.tile = el("div", { className: "tile", title: name, item: i });
    i.canvas = el("canvas");
    shape(i);
    i.btn = el("button", { type: "button", className: "open" });
    i.btn.setAttribute("aria-label", MSG.openLabel(name));
    i.btn.append(i.canvas, el("span", { className: "edit", textContent: MSG.edit }));
    i.btn.onclick = () => view(i);
    const t = el("input", {
        type: "date",
        value: i.date.slice(0, 10),
        max: "9999-12-31",
      }),
      x = el("button", { type: "button", className: "remove" });
    x.append(el("span", { textContent: "×" }));
    i.note = el("small", { textContent: MSG.noDate });
    t.setAttribute("aria-label", MSG.dateLabel(name));
    x.setAttribute("aria-label", MSG.removeLabel(name));
    t.onchange = () => {
      if (t.value) i.date = t.value + i.date.slice(10);
      else t.value = i.date.slice(0, 10);
      note(i);
      show();
      keep();
    };
    x.onclick = () => {
      if (!busy) remove([i]);
    };
    d.append(t);
    note(i);
    if (canCopy) {
      const c = el("button", {
        type: "button",
        className: "quiet",
        textContent: MSG.copy,
      });
      c.setAttribute("aria-label", MSG.copyLabel(name));
      menu.append(c);
      // SafariはクリックのなかでClipboardItemにPromiseを渡す形でないと拒否するので、awaitを挟まない
      c.onclick = () => {
        menu.hidePopover();
        if (busy) return;
        let err, p;
        say(MSG.copying);
        try {
          p = navigator.clipboard.write([
            new ClipboardItem({
              "image/png": stampPng(
                i.file,
                i.date,
                fmt,
                style,
                color,
                i.pos,
                i.turn,
              ).catch((e) => {
                err = e;
                throw e;
              }),
            }),
          ]);
        } catch (e) {
          p = Promise.reject(e);
        }
        p.then(
          () =>
            say(
              MSG.copied,
              { done: true },
            ),
          (e) =>
            say(
              err
                ? MSG.sentence(err.message)
                : (e?.name === "NotAllowedError"
                    ? MSG.clipDenied
                    : MSG.clipFailed) +
                    MSG.rightClick,
            ),
        );
      };
      const s = el("button", {
        type: "button",
        className: "quiet",
        textContent: MSG.copyDateOnly,
      });
      s.setAttribute("aria-label", MSG.copyDateLabel(name));
      menu.append(s);
      s.onclick = () => {
        menu.hidePopover();
        copyStamp(i.date);
      };
    }
    // 写真の情報。EXIFの文字列はtextContentで入れる
    const m = i.meta || {},
      ex = m.exif || {},
      dt = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(ex.date || "");
    const rows = [
      [MSG.camera, ex.camera],
      [MSG.size, MSG.sizeValue(i.w, i.h)],
      [
        MSG.format,
        {
          "image/jpeg": "JPEG",
          "image/png": "PNG",
          "image/webp": "WebP",
        }[m.mime],
      ],
      [MSG.fileSize, bytes(i.file.size)],
      [MSG.quality, m.est > 0 && MSG.qualityValue(Math.round(m.est * 100))],
      [
        MSG.shotAt,
        i.known && MSG.shotValue(dt),
      ],
    ].filter((r) => r[1]);
    const b = el("button", {
        type: "button",
        className: "quiet more",
        textContent: "…",
        popoverTargetElement: menu,
      }),
      info = el("dl");
    b.setAttribute("aria-label", MSG.moreLabel(name));
    for (const [k, v] of rows) {
      const dd = el("dd", { textContent: v });
      if (k === MSG.size) i.sizeText = dd;
      info.append(el("dt", { textContent: k }), dd);
    }
    const out = el("button", {
      type: "button",
      className: "quiet",
      textContent: MSG.remove,
    });
    out.onclick = () => {
      menu.hidePopover();
      x.onclick();
    };
    const adjust = el("button", {
      type: "button",
      className: "quiet",
      textContent: MSG.adjust,
    });
    adjust.onclick = () => {
      menu.hidePopover();
      view(i);
    };
    menu.prepend(adjust);
    menu.append(out, info);
    // ボタンの下に出す。下に入らない時は上に出す
    menu.ontoggle = (e) => {
      if (e.newState !== "open") return;
      const r = b.getBoundingClientRect(),
        { offsetWidth: w, offsetHeight: h } = menu;
      menu.style.left = `${Math.max(8, r.right - w)}px`;
      menu.style.top = `${Math.max(8, r.bottom + h + 8 > innerHeight ? r.top - h : r.bottom)}px`;
    };
    d.append(b);
    i.tile.append(i.btn, x, d, i.note, menu);
  }
  // 撮影日の記録がなく、ファイルの日付のままの写真にだけ出す
  const note = (i) => {
    i.note.hidden = i.known || i.date !== local(i.file.lastModified);
  };
  // 写真を外す。「元に戻す」で同じ並びに戻せる
  function remove(list) {
    const at = list.map((i) => items.indexOf(i));
    items = items.filter((i) => !list.includes(i));
    last = null;
    for (const i of list) {
      io.unobserve(i.tile);
      i.tile.remove();
    }
    tx("files", (s) => list.forEach((i) => s.delete(i.id))).catch(() => {});
    keep();
    show();
    (items.length ? $("pick") : $("pick0")).focus();
    say(MSG.removed(list.length), {
      undo: () => {
        if (busy) return;
        list.forEach((i, n) => items.splice(at[n], 0, i));
        $("grid").replaceChildren(...items.map((i) => i.tile));
        list.forEach((i) => io.observe(i.tile));
        say();
        show();
        store(list);
        keep();
      },
    });
  }
  // 写真がある時は作業の画面、ない時は最初の画面にする。日付の見た目の欄は両方で使う
  function layout(on) {
    document.body.classList.toggle("work", on);
    $("start").hidden = $("about").hidden = on;
    $("grid").hidden = $("tools").hidden = $("foot").hidden = !on;
    $("pick").hidden = !on;
    const look = $("look");
    if (on && look.parentNode !== $("foot")) $("save").before(look);
    if (!on && look.parentNode !== $("startLook")) $("startLook").append(look);
  }
  function show() {
    const n = items.length;
    layout(n > 0);
    $("count").textContent = MSG.count(n);
    $("clr").disabled = !!busy;
    $("grid").classList.toggle("solo", n === 1);
    if (n === 1)
      $("grid").style.setProperty("--ar", items[0].w / items[0].h);
    $("pick").disabled = $("pick0").disabled = !!busy;
    $("save").textContent =
      busy === "save"
        ? MSG.stop
        : n > 1
          ? MSG.saveAll(n)
          : MSG.save;
    $("save").disabled = busy !== "save" && !!busy;
    for (const v of FMT) {
      $("fmt-" + v).checked = v === fmt;
      $("fmt-" + v).nextSibling.textContent = formatDate(
        (items[0] || demo).date,
        v,
      );
    }
    for (const c of document.querySelectorAll(".win"))
      drawSample(c, style, color, (items[0] || demo).date, fmt);
    for (const [s, c] of PRESETS)
      $(`style-${s}-${c}`).checked = s === style && c === color;
    redraw();
  }
  async function add(list) {
    if (busy || !list.length) return;
    busy = "add";
    show();
    say(MSG.loading);
    const todo = [],
      bad = [];
    let heic = 0,
      other = 0,
      n = 0;
    for (const f of list) {
      if (!/\.zip$/i.test(f.name)) {
        todo.push(f);
        continue;
      }
      try {
        todo.push(...(await readZip(await f.open())));
      } catch (e) {
        bad.push(MSG.fileError(f.name, e.message));
      }
    }
    const ok = todo.filter((f) =>
      /\.(hei[cf])$/i.test(f.name)
        ? (heic++, false)
        : /\.(jpe?g|png|webp)$/i.test(f.name) || (other++, false),
    );
    if (!ok[0]?.keep)
      ok.sort((a, b) =>
        (a.dir + a.name).localeCompare(b.dir + b.name, "ja", {
          numeric: true,
        }),
      );
    for (const f of ok) {
      say(MSG.loadingN(++n, ok.length), { at: (n - 1) / ok.length });
      try {
        const file = await f.open(),
          im = await openImage(file),
          img = new Image(),
          url = URL.createObjectURL(file);
        try {
          img.src = url;
          await img.decode();
        } catch {
          throw Error(MSG.cantShow);
        } finally {
          URL.revokeObjectURL(url);
        }
        const e = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(
            im.exif.date || "",
          ),
          known = !!(e && +e[1] && +e[2] && +e[3]);
        // 画面用の縮小画像。枚数が少ない時は大きく表示するので、大きめに持つ
        const w = img.naturalWidth,
          h = img.naturalHeight,
          k = Math.min(
            1,
            (items.length + ok.length > 4 ? 720 : 1600) / Math.max(w, h),
          ),
          pic = document.createElement("canvas"),
          pg = pic.getContext("2d");
        pic.width = Math.max(1, w * k);
        pic.height = Math.max(1, h * k);
        pg.imageSmoothingQuality = "high";
        pg.drawImage(img, 0, 0, pic.width, pic.height);
        const it = {
          id: f.keep?.id || `${Date.now()}-${Math.random()}`,
          pos: f.keep?.pos || null,
          turn: 0,
          file,
          dir: f.dir,
          w,
          h,
          pic,
          known,
          meta: { exif: im.exif, mime: im.mime, est: im.est },
          date: known
            ? `${e[1]}-${e[2]}-${e[3]}T${e[4]}:${e[5]}`
            : local(file.lastModified),
        };
        if (f.keep) it.date = f.keep.date;
        if (f.keep?.turn) rotate(it, f.keep.turn);
        tile(it);
        items.push(it);
        $("grid").append(it.tile);
        layout(true);
        $("count").textContent = MSG.count(items.length);
        io.observe(it.tile);
      } catch (e) {
        bad.push(MSG.fileError(f.name, e.message));
      }
    }
    if (heic)
      bad.push(
        MSG.heicSkipped(heic),
      );
    if (other)
      bad.push(
        MSG.otherSkipped(other),
      );
    if (!ok.length && !bad.length)
      bad.push(MSG.noneFound);
    busy = "";
    say(bad.join("\n"));
    show();
    const fresh = items.filter((i) => !i.kept);
    fresh.forEach((i) => (i.kept = true));
    if (!list[0]?.keep) store(fresh);
    keep();
  }
  const wrap = (fs) =>
    [...fs].map((f) => ({ name: f.name, dir: "", open: async () => f }));
  async function dropped(dt) {
    const files = wrap(dt.files),
      es = [...dt.items]
        .filter((i) => i.kind === "file")
        .map((i) => i.webkitGetAsEntry?.())
        .filter(Boolean);
    if (!es.some((e) => e.isDirectory)) {
      if (files.length) return add(files);
      if (!busy)
        say(
          MSG.noFiles,
        );
      return;
    }
    const out = [];
    try {
      for (const e of es) await walk(e, out);
    } catch {
      return say(
        MSG.folderFailed,
      );
    }
    out.length ? add(out) : say(MSG.folderEmpty);
  }
  // claude.aiの中ではdownloadsだけが保存できる。window.claudeは後から現れることがあるので、使う時に確かめる
  function ask() {
    if (dl || asking || !window.claude?.use) return;
    asking = true;
    window.claude
      .use("downloads")
      .then(
        (d) => {
          dl = d;
          none = !d;
        },
        () => {
          none = true;
        },
      )
      .finally(() => {
        asking = false;
      });
  }
  async function ready() {
    if (dl || (!window.claude?.use && self === top)) return;
    say(MSG.preparing);
    none = false;
    for (
      const end = Date.now() + 1e4;
      !dl && !none && !stop && Date.now() < end;
      await new Promise((r) => setTimeout(r, 100))
    )
      ask();
    if (!dl && !stop) throw { code: "none" };
  }
  async function deliver(filename, data) {
    if (dl) return dl.save({ filename, data });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(data);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  }
  async function make() {
    const out = [],
      bad = [],
      used = new Set(),
      set = [...items];
    let n = 0;
    for (const i of set) {
      if (stop) return null;
      say(MSG.stamping(++n, set.length), { at: (n - 1) / set.length });
      try {
        const blob = await stampFile(
            i.file,
            i.date,
            fmt,
            style,
            color,
            i.pos,
            i.turn,
          ),
          base = i.dir + i.file.name;
        let name = base;
        for (let k = 2; used.has(name.toLowerCase()); k++)
          name = base.replace(/(\.[^.]+)$/, `-${k}$1`);
        used.add(name.toLowerCase());
        out.push({ name, blob, time: i.file.lastModified });
      } catch (e) {
        bad.push(MSG.fileError(i.file.name, e.message));
      }
    }
    if (stop) return null;
    if (!out.length) throw Error(bad.join("\n").replace(MSG.endRe, ""));
    if (set.length === 1)
      return {
        name: out[0].name
          .split("/")
          .pop()
          .replace(/(\.[^.]+)$/, "-date$1"),
        blob: out[0].blob,
        count: 1,
        bad,
      };
    return {
      name: "date-print.zip",
      blob: await makeZip(out),
      count: out.length,
      bad,
    };
  }
  $("save").onclick = async () => {
    if (busy === "save") {
      stop = true;
      say(MSG.stopping);
      return;
    }
    if (busy || !items.length) return;
    busy = "save";
    stop = false;
    show();
    try {
      await ready();
      // 保存を取り消した後に同じ内容で押した時は、作り直さない
      const key = [
          fmt,
          style,
          color,
          ...items.map(
            (i) =>
              `${i.date} ${i.turn}` +
              (i.pos ? ` ${i.pos.x} ${i.pos.y}` : ""),
          ),
        ].join(),
        same =
          last &&
          last.key === key &&
          last.set.length === items.length &&
          last.set.every((x, n) => x === items[n]);
      if (!same) {
        last = null;
        const set = [...items],
          r = await make();
        if (r) last = { ...r, key, set };
      }
      if (last && !stop) {
        await deliver(last.name, last.blob);
        say(
          MSG.exported(last.count, bytes(last.blob.size)) +
            (last.bad.length
              ? `\n${MSG.notIncluded}\n${last.bad.join("\n")}`
              : ""),
          { done: !last.bad.length },
        );
      } else say(MSG.stopped, { done: true });
    } catch (e) {
      say(
        {
          none: canCopy
            ? MSG.saveNoneCopy
            : MSG.saveNone,
          declined: MSG.declined,
          rate_limited:
            MSG.rateLimited,
          too_large:
            MSG.tooLarge,
        }[e?.code] ||
          (e?.code
            ? MSG.saveOther
            : MSG.sentence(e?.message || MSG.saveFailed)),
      );
    }
    busy = "";
    $("hide").hidden = false;
    show();
  };
  $("fmt").innerHTML = FMT.map(
    (v) =>
      `<label><input type="radio" name="fmt" id="fmt-${v}" value="${v}"><span></span></label>`,
  ).join("");
  $("fmt").onchange = (e) => {
    fmt = e.target.value;
    try {
      localStorage.setItem(KEY, fmt);
    } catch {}
    show();
  };
  // 見本は画面の画素の細かさに合わせて描く（CSS では 120×40）
  const D = Math.min(3, Math.max(1, devicePixelRatio || 1));
  $("style").innerHTML = PRESETS.map(([s, c]) => {
    const t = MSG.presets[`${s}-${c}`];
    return `<label title="${t}"><input type="radio" name="style" id="style-${s}-${c}" value="${s} ${c}" aria-label="${t}"><canvas width="${Math.round(120 * D)}" height="${Math.round(40 * D)}"></canvas><span>${t}</span></label>`;
  }).join("");
  for (const [s, c] of PRESETS)
    drawSample($(`style-${s}-${c}`).nextSibling, s, c);
  $("style").onchange = (e) => {
    [style, color] = e.target.value.split(" ");
    try {
      localStorage.setItem(KEY2, style);
      localStorage.setItem(KEY3, color);
    } catch {}
    show();
  };
  $("free").hidden = !canCopy;
  $("fdate").value = demo.date;
  $("fcopy").onclick = () => {
    if ($("fdate").value) copyStamp($("fdate").value);
  };
  $("pick").onclick = $("pick0").onclick = () => $("file").click();
  $("file").onchange = (e) => {
    const f = wrap(e.target.files);
    e.target.value = "";
    add(f);
  };
  addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes("Files"))
      document.body.classList.add("over");
  });
  addEventListener("dragleave", (e) => {
    if (!e.relatedTarget) document.body.classList.remove("over");
  });
  addEventListener("drop", (e) => {
    e.preventDefault();
    document.body.classList.remove("over");
    dropped(e.dataTransfer);
  });
  addEventListener("paste", (e) => {
    const f = e.clipboardData?.files;
    if (f?.length) {
      e.preventDefault();
      add(wrap(f));
    }
  });
  const ro = new ResizeObserver(redraw);
  ro.observe(document.body);
  $("clr").onclick = () => {
    if (!busy && items.length) remove([...items]);
  };
  // メニューは画面に固定して出すので、送ったら閉じる
  addEventListener("scroll", () =>
    document.querySelector(".menu:popover-open")?.hidePopover(),
  );
  show();
  ask();
  restore();
}
