import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/* ادغام کلاس‌های تیلویند — استاندارد shadcn/ui */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* v6.12 — میزبان پوسترها از env: کاتالوگ فقط مسیر نسبیِ /posters/... را دارد و
   NEXT_PUBLIC_POSTERS_BASE آن را به هر هاستی (مثلاً Supabase Storage) وصل می‌کند.
   خالی = پوسترهای محلی public/posters (حالت توسعه). URL مطلق هم دست‌نخورده می‌گذرد. */
export const POSTERS_BASE = process.env.NEXT_PUBLIC_POSTERS_BASE ?? "";

export const posterUrl = (p: string) =>
  p.startsWith("http") || !POSTERS_BASE ? p : `${POSTERS_BASE}${p}`;

/* v6.15 — تریلر: از لینک یوتیوب شناسهٔ ویدیو درمی‌آید تا embed تمیز بسازیم؛
   watch?v=…، youtu.be/…، /embed/… و /shorts/… پشتیبانی می‌شوند */
export function youtubeEmbed(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

/* لینک تریلر ذخیره نشده → جست‌وجوی خودکار «عنوان + سال + trailer» در یوتیوب */
export const trailerSearchUrl = (title: string, year: number | null) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title}${year ? ` ${year}` : ""} trailer`)}`;
