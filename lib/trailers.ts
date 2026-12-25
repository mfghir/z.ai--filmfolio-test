import trailerIds from "@/data/trailers.json";
import type { Item } from "./types";

/* ============================================================================
   v6.21 — تریلر کاتالوگ (بازنویسی قواعد)
   ریشه‌یابی: قبلاً برای هر عنوانی که لینک دستی نداشت، «جست‌وجوی متنی یوتیوب»
   (Piped/Invidious با کلیدواژهٔ عنوان) اجرا می‌شد؛ اولین نتیجه حتی اگر تریلرِ
   فیلمِ دیگری بود جایگزین می‌شد. طبق قاعدهٔ جدید:
   · اولویت: لینک دستی صاحب لیست > endpoint videos رکورد TMDB (در DetailDialog،
     با شناسهٔ ذخیره‌شدهٔ tmdbId) > نقشهٔ ثابت کاتالوگ (data/trailers.json) > هیچ.
   · جست‌وجوی متنی یوتیوب به‌عنوان جایگزین خودکار حذف شد؛ اگر هیچ منبع مطمئنی
     نبود، «حالت ناموجود» با لینک جست‌وجوی دستی (کلیک کاربر) نشان داده می‌شود.
   ============================================================================ */

export const AUTO_TRAILERS: Record<string, string> = trailerIds as Record<string, string>;

/* لینک دستی صاحب لیست — یوتیوبی → شناسه؛ غیر یوتیوبی → external */
export function manualTrailer(
  item: Pick<Item, "trailer">
): { vid: string; auto: false } | { external: string; auto: false } | null {
  if (!item.trailer) return null;
  const m = item.trailer.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
  if (m) return { vid: m[1], auto: false };
  return { external: item.trailer, auto: false };
}

/* نقشهٔ ثابت کاتالوگ (نسخهٔ اولیهٔ عنوان‌های رسمی) — بدون هیچ جست‌وجوی جدید */
export function staticTrailer(item: Pick<Item, "id">): string | null {
  return AUTO_TRAILERS[item.id] ?? null;
}

/* ترکیب قدیمی (لینک دستی > نقشهٔ ثابت) — برای مودال «شانسی» حفظ شده */
export function trailerVideo(
  item: Pick<Item, "id" | "trailer">
): { vid: string; auto: boolean } | { external: string; auto: false } | null {
  const manual = manualTrailer(item);
  if (manual) return manual;
  const vid = staticTrailer(item);
  return vid ? { vid, auto: true } : null;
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
