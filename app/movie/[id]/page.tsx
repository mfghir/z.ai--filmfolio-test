import type { Metadata } from "next";
import seedData from "@/data/movies.json";
import MoviePublicPage from "@/components/public/MoviePublicPage";
import PublicShell from "@/components/public/PublicShell";

/* ============================================================================
   صفحهٔ عمومی هر عنوان کاتالوگ — /movie/[id] (v6.1)
   با خروجی استاتیک، برای همهٔ ۵۷۳ عنوان یک صفحهٔ HTML با <title> واقعی ساخته
   می‌شود؛ دادهٔ تجمیعی اعضا سمت مرورگر از کِش bootApp خوانده می‌شود.
   ============================================================================ */

export const dynamicParams = false; // فقط آی‌دی‌های کاتالوگ — بقیه ۴۰۴

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return (seedData as { items: { id: string }[] }).items.map((m) => ({ id: m.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const m = (seedData as { items: { id: string; t: string; year: number | null }[] }).items.find(
    (x) => x.id === id
  );
  if (!m) return { title: "عنوان | FilmFolio" };
  return {
    title: `${m.t}${m.year ? ` (${m.year})` : ""} | FilmFolio`,
    description: `${m.t} در FilmFolio — امتیاز IMDb، اعضایی که دیده‌اند، میانگین امتیاز شخصی و کامنت‌های منتشرشده.`,
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  return (
    <PublicShell page="movie">
      <MoviePublicPage id={id} />
    </PublicShell>
  );
}
