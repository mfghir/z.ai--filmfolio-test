import trailerIds from "@/data/trailers.json";
import type { Item } from "./types";

/* ============================================================================
   v6.16.1 — تریلرهای خودکار کاتالوگ
   نقشهٔ itemId → videoId با scripts/fetch-trailers.mjs از یوتیوب ساخته شده است.
   اولویت: لینکِ ذخیره‌شدهٔ صاحب لیست > تریلر خودکار کاتالوگ > هیچ.
   ============================================================================ */

export const AUTO_TRAILERS: Record<string, string> = trailerIds as Record<string, string>;

/* شناسهٔ ویدیوی قابل embed برای یک عنوان
   اولویت: لینک دستی یوتیوبی > نقشهٔ ثابت کاتالوگ. لینک دستیِ غیر یوتیوبی (مثلاً آپارات)
   به‌عنوان «external» برمی‌گردد تا کنار تریلر خودکار، دکمهٔ تماشای آن هم بیاید. */
export function trailerVideo(
  item: Pick<Item, "id" | "trailer">
): { vid: string; auto: boolean } | { external: string; auto: false } | null {
  if (item.trailer) {
    const m = item.trailer.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
    if (m) return { vid: m[1], auto: false };
    return { external: item.trailer, auto: false };
  }
  const vid = AUTO_TRAILERS[item.id];
  return vid ? { vid, auto: true } : null;
}

/* ============================================================================
   v6.16.2 — تریلر خودکار زمانِ اجرا (مثل خلاصهٔ ویکی‌پدیا)
   برای عنوان‌هایی که در نقشهٔ ثابت نیستند (عنوان‌های اضافه‌شدهٔ کاربر و کاتالوگ‌های
   دیگر)، با بازکردن مودال از API عمومی Piped/Invidious جست‌وجو می‌شود و نتیجه در
   localStorage کش می‌شود — دفعه‌های بعد آنی است. کشِ منفی هم ذخیره می‌شود تا برای
   عنوان بی‌تریلر هر بار درخواست نزنیم.
   v6.16.4 — نمونه‌ها بازبینی شدند: فقط نمونه‌های زنده (پاسخ ۲۰۰) + خواندن هر دو
   قالب جواب (Piped و Invidious).
   ============================================================================ */
const RUNTIME_CACHE_KEY = "ff.autoTrailers.v1";

/* نوبت‌های جست‌وجو: هر کدام base + مسیر جست‌وجو + قالب جواب */
const SEARCH_ENDPOINTS = [
  { base: "https://api.piped.private.coffee", path: "/search?q={q}&filter=videos", shape: "piped" as const },
  { base: "https://invidious.f5.si", path: "/api/v1/search?q={q}&type=video", shape: "invidious" as const },
  { base: "https://yewtu.be", path: "/api/v1/search?q={q}&type=video", shape: "invidious" as const },
];

const rtKey = (title: string, year?: number | null) =>
  `${title.trim().toLowerCase()}|${year ?? ""}`;

function rtCache(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(RUNTIME_CACHE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

/* جست‌وجوی قبلیِ همین عنوان (کش محلی) — «» یعنی قبلاً گشتیم و تریلری نبود */
export function cachedAutoTrailer(title: string, year?: number | null): string | null {
  const v = rtCache()[rtKey(title, year)];
  return v ? v : null;
}

export async function fetchAutoTrailer(title: string, year?: number | null): Promise<string | null> {
  const key = rtKey(title, year);
  const cache = rtCache();
  if (key in cache) return cache[key] || null; // جواب کش‌شده (حتی منفی)
  const q = `${title} ${year ?? ""} trailer`.replace(/\s+/g, " ").trim();
  for (const ep of SEARCH_ENDPOINTS) {
    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 8000);
      const res = await fetch(ep.base + ep.path.replace("{q}", encodeURIComponent(q)), {
        signal: ac.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const j = (await res.json()) as unknown;
      /* هر دو قالب: Piped → {items:[{url:"…watch?v=ID"}]} · Invidious → [{videoId}] */
      const raw = (ep.shape === "piped" ? (j as { items?: unknown[] }).items : j) ?? [];
      const list = Array.isArray(raw) ? (raw as { title?: string; videoId?: string; url?: string }[]) : [];
      /* اولین نتیجهٔ «تریلر/تیزر/پیش‌پرده» وگرنه اولین نتیجهٔ کلی */
      const hit = list.find((v) => /trailer|teaser|پیش[‌ ]?پرده/i.test(v.title ?? "")) ?? list[0];
      const m = hit?.videoId ?? hit?.url?.match(/v=([\w-]{11})/)?.[1];
      cache[key] = m ? m[1] : ""; // کش منفی: عنوان بی‌تریلر دوباره سرچ نشود
      try {
        localStorage.setItem(RUNTIME_CACHE_KEY, JSON.stringify(cache));
      } catch {}
      return cache[key] || null;
    } catch {
      continue; // نمونهٔ بعدی
    }
  }
  return null; // هیچ نمونه‌ای جواب نداد — کش نمی‌کنیم تا دفعهٔ بعد دوباره تلاش شود
}

/* بندانگشتی ویدیو — برای فاساد پخش‌کننده (روی کلیک iframe جایگزین می‌شود)
   v6.16.4 — مسیر پروکسی‌شده از wsrv.nl: در شبکه‌هایی که دامنه‌های یوتیوب فیلتر
   هستند، بندانگشتی مستقیم i.ytimg.com لود نمی‌شود؛ این مسیر از یک CDN تصویر
   رد می‌شود و همان فایل را می‌دهد. */
export const ytThumb = (vid: string, big = false) =>
  `https://i.ytimg.com/vi/${vid}/${big ? "maxresdefault" : "hqdefault"}.jpg`;

export const ytThumbProxy = (vid: string) =>
  `https://wsrv.nl/?url=i.ytimg.com/vi/${vid}/hqdefault.jpg&n=-1`;

/* URL پخش‌کنندهٔ embed — با rel صفر و پخش خودکار بعد از کلیک روی فاساد */
export const ytEmbedUrl = (vid: string, autoplay = false) =>
  `https://www.youtube-nocookie.com/embed/${vid}?rel=0${autoplay ? "&autoplay=1" : ""}`;
