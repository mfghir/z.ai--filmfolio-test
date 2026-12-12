import type { Label, StateKey } from "./types";

export const DEFAULT_ORIGINS: Label[] = [
  { key: "ko", fa: "کره‌ای" },
  { key: "hw", fa: "هالیوودی" },
  { key: "cn", fa: "چینی" },
  { key: "jp", fa: "ژاپنی" },
];

export const ORIGIN_COLORS: Record<string, string> = {
  ko: "#a78bfa",
  hw: "#f6a12c",
  cn: "#f87171",
  jp: "#2dd4a8",
};

/* کد کشور برای پرچم (تصویر از flagcdn — چون ویندوز ایموجی پرچم را نشان نمی‌دهد) */
export const ORIGIN_FLAGS: Record<string, string> = {
  ko: "kr",
  hw: "us",
  cn: "cn",
  jp: "jp",
};

export const DEFAULT_TYPES: Label[] = [
  { key: "Series", fa: "سریال" },
  { key: "Mini series", fa: "مینی‌سریال" },
  { key: "Cinema", fa: "فیلم سینمایی" },
  { key: "Anime", fa: "انیمه" },
  { key: "Teenage", fa: "نوجوانانه" },
];

export const TYPE_COLORS: Record<string, string> = {
  Series: "#a78bfa",
  "Mini series": "#2dd4a8",
  Cinema: "#f6a12c",
  Anime: "#f472b6",
  Teenage: "#fb7185",
};

/* سیستم نظر شخصی — دقیقاً بر اساس برچسب‌های خود کاربر */
export const STATES: { key: StateKey; fa: string; color: string }[] = [
  { key: "Definitely Watch", fa: "حتماً ببین", color: "#34d399" },
  { key: "Good to see", fa: "دیدنش خوبه", color: "#a3e635" },
  { key: "I like it", fa: "دوستش داشتم", color: "#38bdf8" },
  { key: "Normal", fa: "معمولی", color: "#9aa3b5" },
  { key: "Bad", fa: "بد", color: "#fb923c" },
  { key: "Aweful", fa: "افتضاح", color: "#f87171" },
];

export const stateColor = (k: string, custom?: Label[]) => {
  const c = STATES.find((s) => s.key === k)?.color;
  if (c) return c;
  // نظرهای سفارشی: رنگ بر اساس ترتیب در لیست — از یک پالت هماهنگ با پالت سایت (مرجانی، زرد، سبز، آبی، بنفش)
  const i = custom?.findIndex((s) => s.key === k) ?? -1;
  return ["#ff653f", "#c084fc", "#2dd4a8", "#38bdf8", "#f472b6"][((i % 5) + 5) % 5];
};

/* ---------- ژانر و ردهٔ سنی (v5.0) ----------
   ژانرهای کاتالوگ از دیتاست رسمی IMDb گرفته شده‌اند؛ کلیدها همان نقشهٔ scripts/prefill_imdb.py */
export const DEFAULT_GENRES: Label[] = [
  { key: "g-action", fa: "اکشن" },
  { key: "g-adventure", fa: "ماجراجویی" },
  { key: "g-animation", fa: "انیمیشن" },
  { key: "g-biography", fa: "زندگی‌نامه‌ای" },
  { key: "g-comedy", fa: "کمدی" },
  { key: "g-crime", fa: "جنایی" },
  { key: "g-documentary", fa: "مستند" },
  { key: "g-drama", fa: "درام" },
  { key: "g-family", fa: "خانوادگی" },
  { key: "g-fantasy", fa: "فانتزی" },
  { key: "g-history", fa: "تاریخی" },
  { key: "g-horror", fa: "ترسناک" },
  { key: "g-music", fa: "موسیقی" },
  { key: "g-mystery", fa: "معمایی" },
  { key: "g-romance", fa: "عاشقانه" },
  { key: "g-scifi", fa: "علمی‌تخیلی" },
  { key: "g-sport", fa: "ورزشی" },
  { key: "g-thriller", fa: "هیجان‌انگیز" },
  { key: "g-war", fa: "جنگی" },
  { key: "g-western", fa: "وسترن" },
];

const GENRE_PALETTE = [
  "#a78bfa", "#f6a12c", "#f87171", "#2dd4a8", "#38bdf8",
  "#f472b6", "#c084fc", "#34d399", "#facc15", "#60a5fa",
  "#fb923c", "#4ade80", "#e879f9", "#fb7185", "#22d3ee",
];

export const genreColor = (key: string, custom?: Label[]) => {
  const i = DEFAULT_GENRES.findIndex((g) => g.key === key);
  if (i >= 0) return GENRE_PALETTE[i % GENRE_PALETTE.length];
  const j = custom?.findIndex((g) => g.key === key) ?? -1;
  return GENRE_PALETTE[((j % GENRE_PALETTE.length) + GENRE_PALETTE.length) % GENRE_PALETTE.length];
};

/* ردهٔ سنی — چهار پیش‌فرض با رنگ هشدارِ تدریجی */
export const DEFAULT_AGES: Label[] = [
  { key: "a-all", fa: "همهٔ سنین", },
  { key: "a-12", fa: "مناسب بالای ۱۲ سال" },
  { key: "a-15", fa: "مناسب بالای ۱۵ سال" },
  { key: "a-18", fa: "فقط بزرگسالان (+۱۸)" },
];

export const ageColor = (key: string) => {
  switch (key) {
    case "a-all":
      return "#34d399";
    case "a-12":
      return "#facc15";
    case "a-15":
      return "#fb923c";
    case "a-18":
      return "#f87171";
    default:
      return "#8f8bc0";
  }
};

/* ---------- ادغام گزینه‌های پیش‌فرض و سفارشی ----------
   اگر کاربر در «دسته‌بندی‌های من» نام یک گزینهٔ پیش‌فرض را عوض کند، همان کلید با نامِ تازه برنده می‌شود (v5.0) */
export const mergeLabels = (defaults: Label[], custom: Label[]): Label[] => {
  const map = new Map(defaults.map((l) => [l.key, { ...l }]));
  for (const c of custom) {
    const d = map.get(c.key);
    map.set(c.key, d ? { ...d, fa: c.fa } : { ...c });
  }
  return [...map.values()];
};
export const stateFa = (k: string, custom?: Label[]) =>
  custom?.find((s) => s.key === k)?.fa ?? STATES.find((s) => s.key === k)?.fa ?? k;
export const originFa = (key: string, custom: Label[]) =>
  custom.find((o) => o.key === key)?.fa ?? DEFAULT_ORIGINS.find((o) => o.key === key)?.fa ?? key;
export const typeFa = (key: string, custom: Label[]) =>
  custom.find((t) => t.key === key)?.fa ?? DEFAULT_TYPES.find((t) => t.key === key)?.fa ?? key;
export const genreFa = (key: string, custom?: Label[]) =>
  custom?.find((g) => g.key === key)?.fa ?? DEFAULT_GENRES.find((g) => g.key === key)?.fa ?? key;
export const ageFa = (key: string, custom?: Label[]) =>
  custom?.find((a) => a.key === key)?.fa ?? DEFAULT_AGES.find((a) => a.key === key)?.fa ?? key;
export const typeColor = (key: string) =>
  TYPE_COLORS[key] ?? "#8f8bc0";

/* بدون جداکنندهٔ هزارگان — سال‌ها ۲۰۲۴ می‌شوند، نه ۲٬۰۲۴ */
export const faNum = (n: number | string) =>
  Number(n).toLocaleString("fa-IR", { useGrouping: false });

/* امتیاز IMDb و تعداد رأی — با ممیز و هزارگان فارسی (v5.0) */
export const faRate = (n: number) =>
  Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
export const faBig = (n: number) => Number(n).toLocaleString("fa-IR");
