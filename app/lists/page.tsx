import type { Metadata } from "next";
import ListsPublicPage from "@/components/public/ListsPublicPage";
import PublicShell from "@/components/public/PublicShell";

/* دایرکتوری عمومی لیست‌های اعضا — URL مستقل؛ جزئیات هر لیست با ?l=<id> (v6.1) */
export const metadata: Metadata = {
  title: "لیست‌های عمومی اعضا | FilmFolio",
  description:
    "مجموعه‌های موضوعی اعضای FilmFolio — لیست‌های فیلم و سریال که عمومی ساخته شده‌اند، با URL مستقل برای اشتراک‌گذاری.",
  openGraph: { title: "لیست‌های عمومی اعضا | FilmFolio", type: "website" },
};

export default function Page() {
  return (
    <PublicShell page="lists">
      <ListsPublicPage />
    </PublicShell>
  );
}
