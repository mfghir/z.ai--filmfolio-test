import type { MetadataRoute } from "next";
import seedData from "@/data/movies.json";
import { SITE_URL } from "@/lib/siteUrl";

export const dynamic = "force-static"; // الزام output: export

/* نقشهٔ سایت — با خروجی استاتیک به out/sitemap.xml تبدیل می‌شود (v6.2):
   صفحهٔ اصلی + کشف + لیست‌ها + جست‌وجو + هر ۵۷۳ صفحهٔ عنوان */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const movies = (seedData as { items: { id: string }[] }).items.map((m) => ({
    url: `${SITE_URL}/movie/${m.id}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/discover`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/lists`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/search`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    ...movies,
  ];
}
