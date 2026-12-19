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
const STYLES = STYLE_IDS.map((v) => [v, MSG.styles[v]]);
const FMT = FORMATS;
// 年月日の並び。日本語の画面は年月日で固定し、英語の画面はブラウザの地域の並びに合わせる
const ORDER = LANG !== "en" ? "ymd" : dateOrder(navigator.language);
const formatDate = (v, f) => formatText(v, f, ORDER);
const openImage = (file) => localize(openRaw(file));
const stampFile = (file, date, fmt, style, pos, turn) =>
  localize(stampFileText(file, formatDate(date, fmt), style, pos, turn));
const stampPng = (file, date, fmt, style, pos, turn) =>
  localize(stampPngText(file, formatDate(date, fmt), style, pos, turn));
const stampOnly = (date, fmt, style) =>
  stampOnlyText(formatDate(date, fmt), style);
const drawStamp = (g, w, h, date, fmt, style, pos) =>
  drawText(g, w, h, formatDate(date, fmt), style, pos);

const le32 = (u, p) =>
  (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0;

/* ---------- ZIP（無圧縮） ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++)
    n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
async function makeZip(list) {
  const body = [],
    dir = [];
  let at = 0,
    dirLen = 0;
  for (const { name, blob, time } of list) {
    const u = new Uint8Array(await blob.arrayBuffer()),
      n = new TextEncoder().encode(name),
      d = new Date(time);
    let c = ~0;
    for (let i = 0; i < u.length; i++)
      c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8);
    c = ~c >>> 0;
    const head = (sig, extra) => {
      const b = new Uint8Array(extra ? 46 : 30),
        v = new DataView(b.buffer),
        o = extra ? 2 : 0;
      v.setUint32(0, sig, true);
      if (extra) v.setUint16(4, 20, true);
      v.setUint16(4 + o, 20, true);
      v.setUint16(6 + o, 0x800, true);
      v.setUint16(
        10 + o,
        (d.getHours() << 11) |
          (d.getMinutes() << 5) |
          (d.getSeconds() >> 1),
        true,
      );
      v.setUint16(
        12 + o,
        (Math.max(0, d.getFullYear() - 1980) << 9) |
          ((d.getMonth() + 1) << 5) |
          d.getDate(),
        true,
      );
      v.setUint32(14 + o, c, true);
      v.setUint32(18 + o, u.length, true);
      v.setUint32(22 + o, u.length, true);
      v.setUint16(26 + o, n.length, true);
      if (extra) v.setUint32(42, at, true);
      return b;
    };
    dir.push(head(0x02014b50, true), n);
    dirLen += 46 + n.length;
    body.push(head(0x04034b50, false), n, blob);
    at += 30 + n.length + u.length;
    if (at > 4e9)
      throw Error(
        MSG.zipTooBig,
      );
  }
  const e = new Uint8Array(22),
    v = new DataView(e.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, list.length, true);
  v.setUint16(10, list.length, true);
  v.setUint32(12, dirLen, true);
  v.setUint32(16, at, true);
  return new Blob([...body, ...dir, e], { type: "application/zip" });
}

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
    KEY2 = "date-print-style";
  let fmt = "ymd",
    style = STYLES[0][0],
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
    if (STYLES.some((x) => x[0] === u)) style = u;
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
  const say = (t) => {
    $("msg").textContent = t || "";
    if (t) $("foot").hidden = false;
  };
  const copyStamp = (date) => {
    let p;
    say(MSG.copying);
    try {
      p = navigator.clipboard.write([
        new ClipboardItem({ "image/png": stampOnly(date, fmt, style) }),
      ]);
    } catch (e) {
      p = Promise.reject(e);
    }
    p.then(
      () =>
        say(
          MSG.stampCopied,
        ),
      (e) =>
        say(
          e?.name === "NotAllowedError"
            ? MSG.clipDenied
            : MSG.clipFailed,
        ),
    );
  };

  function sample() {
    const c = document.createElement("canvas"),
      w = (c.width = 1500),
      h = (c.height = 1000),
      g = c.getContext("2d");
    const grad = (a, b, ...s) => {
      const r = g.createLinearGradient(0, a, 0, b);
      s.forEach((x, i) => r.addColorStop(i / (s.length - 1), x));
      return r;
    };
    const blob = (col, pts) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, pts[0]);
      const n = pts.length - 1;
      for (let i = 1; i <= n; i++) {
        const x = (w * i) / n,
          q = (w * (i - 0.5)) / n;
        g.bezierCurveTo(q, pts[i - 1], q, pts[i], x, pts[i]);
      }
      g.lineTo(w, h);
      g.fill();
    };
    g.fillStyle = grad(0, 600, "#31527f", "#c07f92", "#f8b678");
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffe9bd";
    g.beginPath();
    g.arc(1010, 500, 74, 0, 7);
    g.fill();
    blob("#8d6f92", [520, 470, 540, 500, 560, 520, 490]);
    blob("#5d587f", [560, 530, 480, 570, 590, 570, 560]);
    g.fillStyle = grad(590, 1000, "#d99187", "#3d5478", "#1e3350");
    g.fillRect(0, 590, w, h);
    g.fillStyle = "#ffe0ac";
    for (let i = 0; i < 17; i++) {
      const y = 600 + i * 17,
        l = 150 - i * 5 + ((i * 53) % 60);
      g.globalAlpha = 0.85 - i * 0.04;
      g.fillRect(1010 - l / 2 + ((i * 37) % 30) - 15, y, l, 5);
    }
    g.globalAlpha = 1;
    g.fillStyle = "#182338";
    g.beginPath();
    g.moveTo(330, 690);
    g.lineTo(610, 690);
    g.quadraticCurveTo(580, 745, 540, 745);
    g.lineTo(380, 745);
    g.quadraticCurveTo(345, 735, 330, 690);
    g.fill();
    g.fillStyle = "#f7e5d2";
    g.beginPath();
    g.moveTo(462, 675);
    g.lineTo(462, 390);
    g.quadraticCurveTo(600, 540, 592, 675);
    g.fill();
    g.fillStyle = "#dba592";
    g.beginPath();
    g.moveTo(446, 675);
    g.lineTo(446, 440);
    g.quadraticCurveTo(370, 570, 352, 675);
    g.fill();
    blob("#101a2b", [850, 900, 930, 950, 975, 985, 990]);
    return c;
  }
  const demo = {
    pic: sample(),
    w: 1500,
    h: 1000,
    date: local(Date.now()),
    canvas: $("demo"),
  };
  function paint(i, c = i.canvas) {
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
    drawStamp(g, c.width, c.height, i.date, fmt, style, i.pos);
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
        stampRect(i.w, i.h, s, normalizeStyle(style), i.pos);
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
    i.canvas.style.aspectRatio = `${i.w}/${i.h}`;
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

  function tile(i) {
    const el = (t, p = {}) => Object.assign(document.createElement(t), p),
      d = el("div"),
      name = i.file.name;
    i.tile = el("div", { className: "tile", title: name, item: i });
    i.canvas = el("canvas");
    i.canvas.style.aspectRatio = `${i.w}/${i.h}`;
    i.btn = el("button", { type: "button", className: "open" });
    i.btn.setAttribute("aria-label", MSG.openLabel(name));
    i.btn.append(i.canvas);
    i.btn.onclick = () => view(i);
    const t = el("input", {
        type: "date",
        value: i.date.slice(0, 10),
        max: "9999-12-31",
      }),
      x = el("button", { type: "button", textContent: "×" });
    t.setAttribute("aria-label", MSG.dateLabel(name));
    x.setAttribute("aria-label", MSG.removeLabel(name));
    t.onchange = () => {
      if (t.value) i.date = t.value + i.date.slice(10);
      else t.value = i.date.slice(0, 10);
      show();
      keep();
    };
    x.onclick = () => {
      if (busy) return;
      items = items.filter((o) => o !== i);
      io.unobserve(i.tile);
      i.tile.remove();
      say("");
      show();
      tx("files", (s) => s.delete(i.id)).catch(() => {});
      keep();
    };
    d.append(t);
    if (!i.known)
      d.append(el("small", { textContent: MSG.noDate }));
    if (canCopy) {
      const c = el("button", {
        type: "button",
        className: "copy",
        textContent: MSG.copy,
      });
      c.setAttribute("aria-label", MSG.copyLabel(name));
      d.append(c);
      // SafariはクリックのなかでClipboardItemにPromiseを渡す形でないと拒否するので、awaitを挟まない
      c.onclick = () => {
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
        className: "copy",
        textContent: MSG.copyDateOnly,
      });
      s.setAttribute("aria-label", MSG.copyDateLabel(name));
      d.append(s);
      s.onclick = () => copyStamp(i.date);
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
        className: "copy",
        textContent: MSG.info,
      }),
      dl = el("dl", { hidden: true });
    b.setAttribute("aria-label", MSG.infoLabel(name));
    b.setAttribute("aria-expanded", "false");
    for (const [k, v] of rows) {
      const dd = el("dd", { textContent: v });
      if (k === MSG.size) i.sizeText = dd;
      dl.append(el("dt", { textContent: k }), dd);
    }
    b.onclick = () => {
      dl.hidden = !dl.hidden;
      b.setAttribute("aria-expanded", String(!dl.hidden));
    };
    d.append(b, x);
    i.tile.append(i.btn, d, dl);
  }
  function show() {
    const n = items.length;
    $("start").hidden = n > 0;
    $("grid").hidden = !n;
    $("pick").hidden = !n;
    $("clear").hidden = !n;
    if (!n) $("clr").hidden = !($("clr2").hidden = true);
    $("grid").classList.toggle("solo", n === 1);
    if (n === 1)
      $("grid").style.setProperty("--ar", items[0].w / items[0].h);
    $("foot").hidden = !n && !canCopy && !$("msg").textContent;
    $("fmt").hidden = $("style").hidden = !n && !canCopy;
    $("save").hidden = !n;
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
    for (const [v] of STYLES) $("style-" + v).checked = v === style;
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
      say(MSG.loadingN(++n, ok.length));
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
        $("grid").hidden = false;
        $("start").hidden = true;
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
      say(MSG.stamping(++n, set.length));
      try {
        const blob = await stampFile(
            i.file,
            i.date,
            fmt,
            style,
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
        );
      } else say(MSG.stopped);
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
  $("style").innerHTML = STYLES.map(
    ([v, t]) =>
      `<label><input type="radio" name="style" id="style-${v}" value="${v}"><span>${t}</span></label>`,
  ).join("");
  $("style").onchange = (e) => {
    style = e.target.value;
    try {
      localStorage.setItem(KEY2, style);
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
    $("clr").hidden = true;
    $("clr2").hidden = false;
    $("clrn").focus();
  };
  $("clrn").onclick = () => {
    $("clr2").hidden = true;
    $("clr").hidden = false;
    $("clr").focus();
  };
  $("clry").onclick = () => {
    if (busy) return;
    for (const i of items) io.unobserve(i.tile);
    items = [];
    last = null;
    $("grid").replaceChildren();
    say("");
    show();
    $("pick0").focus();
    clearTimeout(tm);
    tx("files", (s) => s.clear()).catch(() => {});
    tx("state", (s) => s.clear()).catch(() => {});
  };
  show();
  ask();
  restore();
}
