import type { Metadata } from "next";
import PublicShell from "@/components/public/PublicShell";
import SearchPage from "@/components/public/SearchPage";

/* جست‌وجوی سراسری — URL مستقل؛ نتیجه‌ها سمت مرورگر (v6.2) */
export const metadata: Metadata = {
  title: "جست‌وجو | FilmFolio",
  description: "جست‌وجوی سراسری در عنوان‌های کاتالوگ، اعضا و لیست‌های عمومی FilmFolio.",
};

export default function Page() {
  return (
    <PublicShell page="search">
      <SearchPage />
    </PublicShell>
  );
}
