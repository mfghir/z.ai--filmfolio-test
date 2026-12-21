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
   دیگر)، با بازکردن مودال از API عمومی Piped (سازگار با CORS) جست‌وجو می‌شود و
   نتیجه در localStorage کش می‌شود — دفعه‌های بعد آنی است. کشِ منفی هم ذخیره
   می‌شود تا برای عنوان بی‌تریلر هر بار درخواست نزنیم.
   ============================================================================ */
const RUNTIME_CACHE_KEY = "ff.autoTrailers.v1";

const PIPED_INSTANCES = [
  "https://api.piped.private.coffee",
  "https://pipedapi.reallyaweso.me",
  "https://pipedapi.leptons.xyz",
  "https://api-piped.mha.fi",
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
  for (const base of PIPED_INSTANCES) {
    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 8000);
      const res = await fetch(`${base}/search?q=${encodeURIComponent(q)}&filter=videos`, {
        signal: ac.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const j = (await res.json()) as { items?: { url?: string; title?: string }[] };
      const vids = j.items ?? [];
      /* اولین نتیجهٔ «تریلر/تیزر/پیش‌پرده» وگرنه اولین نتیجهٔ کلی */
      const hit = vids.find((v) => /trailer|teaser|پیش[‌ ]?پرده/i.test(v.title ?? "")) ?? vids[0];
      const m = hit?.url?.match(/v=([\w-]{11})/);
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

/* بندانگشتی ویدیو — برای فاساد پخش‌کننده (روی کلیک iframe جایگزین می‌شود) */
export const ytThumb = (vid: string, big = false) =>
  `https://i.ytimg.com/vi/${vid}/${big ? "maxresdefault" : "hqdefault"}.jpg`;

/* URL پخش‌کنندهٔ embed — با rel صفر و پخش خودکار بعد از کلیک روی فاساد */
export const ytEmbedUrl = (vid: string, autoplay = false) =>
  `https://www.youtube-nocookie.com/embed/${vid}?rel=0${autoplay ? "&autoplay=1" : ""}`;
