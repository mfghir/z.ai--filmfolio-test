import trailerIds from "@/data/trailers.json";
import type { Item } from "./types";

/* ============================================================================
   v6.16.1 — تریلرهای خودکار کاتالوگ
   نقشهٔ itemId → videoId با scripts/fetch-trailers.mjs از یوتیوب ساخته شده است.
   اولویت: لینکِ ذخیره‌شدهٔ صاحب لیست > تریلر خودکار کاتالوگ > هیچ.
   ============================================================================ */

export const AUTO_TRAILERS: Record<string, string> = trailerIds as Record<string, string>;

/* شناسهٔ ویدیوی قابل embed برای یک عنوان — null یعنی تریلر یوتیوبی نداریم */
export function trailerVideo(item: Pick<Item, "id" | "trailer">): { vid: string; auto: boolean } | null {
  if (item.trailer) {
    const m = item.trailer.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
    return m ? { vid: m[1], auto: false } : null; // لینک غیر یوتیوب — فقط دکمهٔ تماشا
  }
  const vid = AUTO_TRAILERS[item.id];
  return vid ? { vid, auto: true } : null;
}

/* بندانگشتی ویدیو — برای فاساد پخش‌کننده (روی کلیک iframe جایگزین می‌شود) */
export const ytThumb = (vid: string, big = false) =>
  `https://i.ytimg.com/vi/${vid}/${big ? "maxresdefault" : "hqdefault"}.jpg`;

/* URL پخش‌کنندهٔ embed — با rel صفر و پخش خودکار بعد از کلیک روی فاساد */
export const ytEmbedUrl = (vid: string, autoplay = false) =>
  `https://www.youtube-nocookie.com/embed/${vid}?rel=0${autoplay ? "&autoplay=1" : ""}`;
