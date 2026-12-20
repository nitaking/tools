/* ---------- ZIP とフォルダの読み込み ---------- */
// 文言は持たない。使う側が code を自分の言語の文に置き換える
export class ZipReadError extends Error {
  readonly code: "zipBroken" | "zipHuge" | "zipMethod";
  constructor(code: ZipReadError["code"]) {
    super(code);
    this.name = "ZipReadError";
    this.code = code;
  }
}

// 中身は、使う時に open で取り出す
export interface FileEntry {
  name: string;
  // 入っていたフォルダ。"a/b/" の形で、無ければ空
  dir: string;
  open(): Promise<File>;
}

const le32 = (u: Uint8Array, p: number) =>
  (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0;

export async function readZip(file: Blob): Promise<FileEntry[]> {
  const tail = new Uint8Array(
    await file.slice(Math.max(0, file.size - 65557)).arrayBuffer(),
  );
  let e = tail.length - 22;
  while (e >= 0 && le32(tail, e) !== 0x06054b50) e--;
  if (e < 0) throw new ZipReadError("zipBroken");
  const at = le32(tail, e + 16),
    len = le32(tail, e + 12);
  if (at === 0xffffffff) throw new ZipReadError("zipHuge");
  const u = new Uint8Array(await file.slice(at, at + len).arrayBuffer()),
    u16 = (p: number) => u[p] | (u[p + 1] << 8),
    out: FileEntry[] = [];
  for (let p = 0; p + 46 <= u.length && le32(u, p) === 0x02014b50; ) {
    const n = u16(p + 28),
      path = new TextDecoder().decode(u.subarray(p + 46, p + 46 + n)),
      name = path.split("/").pop(),
      method = u16(p + 10),
      size = le32(u, p + 20),
      head = le32(u, p + 42),
      t = u16(p + 12),
      d = u16(p + 14);
    p += 46 + n + u16(p + 30) + u16(p + 32);
    if (!name || name[0] === "." || path.startsWith("__MACOSX/")) continue;
    const time = +new Date(
      1980 + (d >> 9),
      ((d >> 5) & 15) - 1,
      d & 31,
      t >> 11,
      (t >> 5) & 63,
      (t & 31) * 2,
    );
    out.push({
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
            b.stream().pipeThrough(new DecompressionStream("deflate-raw")),
          ).blob();
        else if (method) throw new ZipReadError("zipMethod");
        return new File([b], name, { lastModified: time });
      },
    });
  }
  return out;
}

// ドロップされたファイルやフォルダの中を、下の階層まで out に並べる
export async function walk(e: FileSystemEntry, out: FileEntry[]) {
  if (e.isFile) {
    const file = await new Promise<File>((r, x) =>
      (e as FileSystemFileEntry).file(r, x),
    );
    out.push({
      name: file.name,
      dir: e.fullPath.slice(1, -e.name.length),
      open: async () => file,
    });
  } else {
    const rd = (e as FileSystemDirectoryEntry).createReader();
    for (
      let b: FileSystemEntry[];
      (b = await new Promise<FileSystemEntry[]>((r, x) => rd.readEntries(r, x)))
        .length;
    )
      for (const c of b) if (c.name[0] !== ".") await walk(c, out);
  }
}
