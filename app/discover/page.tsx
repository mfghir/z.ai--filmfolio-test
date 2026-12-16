import type { Metadata } from "next";
import DiscoverPage from "@/components/public/DiscoverPage";
import PublicShell from "@/components/public/PublicShell";

/* صفحهٔ عمومی کشف عنوان‌ها — URL مستقل، بدون اکانت (v6.1) */
export const metadata: Metadata = {
  title: "کشف عنوان‌ها | FilmFolio",
  description:
    "کاتالوگ کامل فیلم‌ها و سریال‌های FilmFolio با امتیاز رسمی IMDb، فیلتر دسته/نوع/ژانر و شمار اعضایی که هر عنوان را دیده‌اند.",
  openGraph: { title: "کشف عنوان‌ها | FilmFolio", type: "website" },
};

export default function Page() {
  return (
    <PublicShell page="discover">
      <DiscoverPage />
    </PublicShell>
  );
}
