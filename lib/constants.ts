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
export const stateFa = (k: string, custom?: Label[]) =>
  STATES.find((s) => s.key === k)?.fa ?? custom?.find((s) => s.key === k)?.fa ?? k;
export const originFa = (key: string, custom: Label[]) =>
  DEFAULT_ORIGINS.find((o) => o.key === key)?.fa ??
  custom.find((o) => o.key === key)?.fa ??
  key;
export const typeFa = (key: string, custom: Label[]) =>
  DEFAULT_TYPES.find((t) => t.key === key)?.fa ??
  custom.find((t) => t.key === key)?.fa ??
  key;
export const typeColor = (key: string) =>
  TYPE_COLORS[key] ?? "#8f8bc0";

/* بدون جداکنندهٔ هزارگان — سال‌ها ۲۰۲۴ می‌شوند، نه ۲٬۰۲۴ */
export const faNum = (n: number | string) =>
  Number(n).toLocaleString("fa-IR", { useGrouping: false });
