// 読み込んだ写真をこのブラウザ（IndexedDB）に残す。files に元のファイル、state に並び順と写真ごとの値を入れる。
// 使えない時は、残さずに動く

export interface Kept {
  id: string;
  date: string;
  noDate: boolean;
  pos: { x: number; y: number } | null;
  turn: number;
  checked: boolean;
}
export interface Stored {
  file: File;
  dir: string;
}

const db = new Promise<IDBDatabase | null>((r) => {
  try {
    // 保存済みの写真を引き継ぐため、DB の名前は date-print-pro のままにする
    const q = indexedDB.open("date-print-pro", 1);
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

async function write(name: string, f: (s: IDBObjectStore) => void) {
  const d = await db;
  if (!d) return;
  await new Promise<void>((ok, ng) => {
    const t = d.transaction(name, "readwrite");
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => ng(t.error);
    f(t.objectStore(name));
  });
}
async function read<T>(
  name: string,
  f: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  const d = await db;
  if (!d) return;
  return new Promise((ok, ng) => {
    const q = f(d.transaction(name).objectStore(name));
    q.onsuccess = () => ok(q.result);
    q.onerror = () => ng(q.error);
  });
}

export const putFile = (id: string, v: Stored) =>
  write("files", (s) => s.put(v, id));
export const dropFiles = (ids: string[]) =>
  write("files", (s) => ids.forEach((id) => s.delete(id)));
export const putList = (list: Kept[]) =>
  write("state", (s) => s.put(list, "list"));

// 前回の写真。一覧に無いのに残っているファイルは消す
export async function readAll(): Promise<(Kept & Stored)[]> {
  const list: Kept[] = (await read("state", (s) => s.get("list"))) ?? [],
    ids = new Set(list.map((k) => k.id)),
    lost = ((await read("files", (s) => s.getAllKeys())) ?? []).filter(
      (k) => !ids.has(String(k)),
    ),
    out: (Kept & Stored)[] = [];
  if (lost.length) await dropFiles(lost.map(String));
  for (const k of list) {
    // 読めない写真だけを飛ばす
    const f: Stored | undefined = await read("files", (s) => s.get(k.id)).catch(
      () => undefined,
    );
    if (f) out.push({ ...k, ...f });
  }
  return out;
}
