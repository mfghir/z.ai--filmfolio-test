import type { Metadata } from "next";
import AboutPage from "@/components/public/AboutPage";
import PublicShell from "@/components/public/PublicShell";

/* v6.16.3 — صفحهٔ عمومی «درباره ما» — URL مستقل /about */
export const metadata: Metadata = {
  title: "درباره ما | FilmFolio — تماشاخانه",
  description:
    "داستان تماشاخانه (FilmFolio): پورتفولیوی شخصی فیلم و سریال با امتیاز شش‌سطحی، نظر صوتی، اتاق تماشای جمعی و اشتراک‌گذاری با دوستان — بدون تبلیغ.",
  openGraph: { title: "درباره ما | FilmFolio", type: "website" },
};

export default function Page() {
  return (
    <PublicShell page="about">
      <AboutPage />
    </PublicShell>
  );
}
