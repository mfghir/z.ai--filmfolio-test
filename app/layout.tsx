import type { Metadata } from "next";
import { SITE_URL } from "@/lib/siteUrl";
import "./globals.css";

/* ============================================================================
   v6.13 — فونت‌ها دیگر با next/font پردازش نمی‌شوند؛ سلف-هاست ساده:
   فایل‌های woff2 در public/fonts و @font-face در globals.css.
   مزیت: فایل فونت در خروجی استاتیک مسیر شفاف دارد (out/fonts/…)، در هر هاستی
   و بدون هیچ وابستگی بیرونی لود می‌شود و با preload برای وزن‌های پرکاربرد
   فلشِ «فونت نانوشته» حذف می‌شود. display:swap هم در @font-face هست.
   ============================================================================ */

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL), // v6.2 — مبنای OG tags و sitemap
  title: "FilmFolio | پروندهٔ فیلم‌هایی که دیدم",
  description:
    "FilmFolio — فهرست شخصی فیلم‌ها، سریال‌ها و انیمه‌هایی که دیدی، با نظرت: ثبت‌نام و پروفایل شخصی، لیست کاربران و اشتراک‌گذاری نظرات.",
  openGraph: {
    siteName: "FilmFolio",
    type: "website",
    locale: "fa_IR",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        {/* دو وزن پرکاربرد — preload تا اولین رنگ‌آمیزی متن با وزیرمتن باشد */}
        <link rel="preload" href="/fonts/Vazirmatn-Regular.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/Vazirmatn-Bold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="antialiased">
        {/* تم ذخیره‌شده قبل از نقاشی صفحه اعمال شود تا فلشِ تم اشتباه نبینیم */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('filmfolio-theme');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(e){}",
          }}
        />
        {children}
      </body>
    </html>
  );
}
