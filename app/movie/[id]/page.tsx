import type { Metadata } from "next";
import seedData from "@/data/movies.json";
import MoviePublicPage from "@/components/public/MoviePublicPage";
import PublicShell from "@/components/public/PublicShell";
import { SITE_URL } from "@/lib/siteUrl";
import { posterUrl } from "@/lib/utils";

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
  const m = (seedData as { items: { id: string; t: string; year: number | null; poster: string | null }[] }).items.find(
    (x) => x.id === id
  );
  if (!m) return { title: "عنوان | FilmFolio" };
  const title = `${m.t}${m.year ? ` (${m.year})` : ""}`;
  const description = `${m.t} در FilmFolio — امتیاز IMDb، اعضایی که دیده‌اند، میانگین امتیاز شخصی و کامنت‌های منتشرشده.`;
  return {
    title: `${title} | FilmFolio`,
    description,
    /* v6.2 — کارت اشتراک‌گذاری (تلگرام/واتساپ/توییتر) با پوستر واقعی فیلم */
    alternates: { canonical: `${SITE_URL}/movie/${id}` },
    openGraph: {
      title,
      description,
      type: "video.movie",
      url: `${SITE_URL}/movie/${id}`,
      images: m.poster ? [{ url: posterUrl(m.poster), alt: title }] : [],
    },
    twitter: {
      card: m.poster ? "summary_large_image" : "summary",
      title,
      description,
      images: m.poster ? [posterUrl(m.poster)] : [],
    },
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
