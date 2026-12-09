import type { Metadata } from "next";
import localFont from "next/font/local";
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

export const metadata: Metadata = {
  title: "تماشاخانهٔ من | فیلم‌ها و سریال‌هایی که دیدم",
  description:
    "فهرست شخصی فیلم‌ها، سریال‌ها و انیمه‌هایی که دیدم — کره‌ای، هالیوودی، چینی و ژاپنی — با نظر تک‌کلمه‌ای دربارهٔ هرکدام.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
