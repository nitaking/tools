export const FORMATS = ["ymd", "full", "dt"] as const;
export type DateFormat = (typeof FORMATS)[number];

// 年月日の並び
export type DateOrder = "ymd" | "mdy" | "dmy";

// 地域の年月日の並び。月日年・日月年のどちらでもなければ年月日
export function dateOrder(locale: string): DateOrder {
  const o = new Intl.DateTimeFormat(locale)
    .formatToParts(new Date(2001, 1, 3))
    .map(
      (x) =>
        (({ year: "y", month: "m", day: "d" }) as Record<string, string>)[
          x.type
        ] || "",
    )
    .join("");
  return o === "mdy" || o === "dmy" ? o : "ymd";
}

// v は "2026-08-15T14:30" の形。読めない時は空文字
export function formatDate(
  v: string | null | undefined,
  f: DateFormat,
  order: DateOrder,
): string {
  const a = /^(\d{4,})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(v || "");
  if (!a) return "";
  const [, y, m0, d0, H, M] = a,
    yy = `'${y.slice(-2)}`,
    mm = String(+m0).padStart(2),
    dd = String(+d0).padStart(2),
    s = {
      ymd: `${yy} ${mm} ${dd}`,
      mdy: `${mm} ${dd} ${yy}`,
      dmy: `${dd} ${mm} ${yy}`,
    }[order].trimStart(),
    full = {
      ymd: `${y}.${m0}.${d0}`,
      mdy: `${m0}.${d0}.${y}`,
      dmy: `${d0}.${m0}.${y}`,
    }[order];
  return { ymd: s, full, dt: `${s}  ${H}:${M}` }[f];
}
