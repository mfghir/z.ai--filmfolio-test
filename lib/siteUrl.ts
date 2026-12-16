/* آدرس پایهٔ سایت — برای sitemap/robots/OG tags.
   در Vercel متغیر محیطی NEXT_PUBLIC_SITE_URL را مثلاً روی
   "https://filmfolio.vercel.app" بگذار؛ پیش‌فرض لوکال است. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
