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
