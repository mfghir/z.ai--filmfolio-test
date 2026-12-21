import type { Metadata } from "next";
import ContactPage from "@/components/public/ContactPage";
import PublicShell from "@/components/public/PublicShell";

/* v6.16.3 — صفحهٔ عمومی «تماس با ما» — URL مستقل /contact */
export const metadata: Metadata = {
  title: "تماس با ما | FilmFolio — تماشاخانه",
  description:
    "راه‌های ارتباط با تماشاخانه: ایمیل، فرم تماس و پروفایل ادمین — برای پیشنهاد قابلیت، گزارش مشکل یا همکاری. پاسخ حداکثر تا ۴۸ ساعت.",
  openGraph: { title: "تماس با ما | FilmFolio", type: "website" },
};

export default function Page() {
  return (
    <PublicShell page="contact">
      <ContactPage />
    </PublicShell>
  );
}
