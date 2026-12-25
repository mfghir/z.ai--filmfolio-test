import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/* ادغام کلاس‌های تیلویند — استاندارد shadcn/ui */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* v6.12 — میزبان پوسترها از env: کاتالوگ فقط مسیر نسبیِ /posters/... را دارد و
   NEXT_PUBLIC_POSTERS_BASE آن را به هر هاستی (مثلاً Supabase Storage) وصل می‌کند.
   خالی = پوسترهای محلی public/posters (حالت توسعه). URL مطلق هم دست‌نخورده می‌گذرد.
   v6.16.5 — تصاویر upload.wikimedia.org (نتایج سرچ پوستر و پوسترهای ذخیره‌شدهٔ
   ویکی) در خیلی از شبکه‌های ایران باز نمی‌شوند؛ همه از پروکسی تصویر wsrv.nl رد
   می‌شوند تا جستجوی پوستر واقعاً کار کند. بقیهٔ هاست‌ها دست‌نخورده.
   v6.20 — پوسترهای image.tmdb.org هم از همین پروکسی می‌روند (همان مشکل شبکه). */
export const POSTERS_BASE = process.env.NEXT_PUBLIC_POSTERS_BASE ?? "";

export const wikiImgProxy = (p: string) =>
  p.startsWith("https://upload.wikimedia.org/") || p.startsWith("https://image.tmdb.org/")
    ? `https://wsrv.nl/?url=${encodeURIComponent(p)}&w=640&output=jpg&q=82`
    : p;

export const posterUrl = (p: string) => {
  if (!p || p.startsWith("data:")) return p;
  if (p.startsWith("http")) return wikiImgProxy(p);
  return POSTERS_BASE ? `${POSTERS_BASE}${p}` : p;
};

/* v6.15 — تریلر: از لینک یوتیوب شناسهٔ ویدیو درمی‌آید تا embed تمیز بسازیم؛
   watch?v=…، youtu.be/…، /embed/… و /shorts/… پشتیبانی می‌شوند */
export function youtubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

/* لینک تریلر ذخیره نشده → جست‌وجوی خودکار «عنوان + سال + trailer» در یوتیوب */
export const trailerSearchUrl = (title: string, year: number | null) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title}${year ? ` ${year}` : ""} trailer`)}`;

/* v6.16 — نرمال‌سازی متن برای جست‌وجو: ی/ک عربی → فارسی، حذف اعراب و نیم‌فاصله،
   یک‌سان‌سازی همزه‌ها — تا جست‌وجوی نام کاربر با هر صفحه‌کلیدی نتیجه بدهد */
export const normText = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "") // اعراب، تشدید، کشیده
    .replace(/[\u200c\u200e\u200f]/g, " ") // نیم‌فاصله و نشانه‌های جهت → فاصله
    .replace(/[يۍ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[أإٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ی")
    .replace(/\s+/g, " ")
    .trim();
