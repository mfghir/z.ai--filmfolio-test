import type { Metadata } from "next";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/siteUrl";
import "./globals.css";

/* وزیرمتن به‌صورت لوکال — بدون وابستگی به گوگل‌فونتس، آفلاین هم کار می‌کند */
const vazirmatn = localFont({
  src: [
    { path: "./fonts/Vazirmatn-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Vazirmatn-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Vazirmatn-Bold.woff2", weight: "700", style: "normal" },
    { path: "./fonts/Vazirmatn-ExtraBold.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-vazirmatn",
  display: "swap",
});

/* v6.9 — مانروپ فقط برای نویسه‌های لاتین (کد دعوت، ایمیل، عناوین انگلیسی و اعداد لاتین)؛
   فارسی در مانروپ نیست و به وزیرمتن می‌افتد — ترتیب در استک font-sans از globals.css */
const manrope = localFont({
  src: [{ path: "./fonts/Manrope-Variable.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-manrope",
  display: "swap",
});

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
    <html lang="fa" dir="rtl" className={`${vazirmatn.variable} ${manrope.variable}`}>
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
