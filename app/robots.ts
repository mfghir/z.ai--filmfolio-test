import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

export const dynamic = "force-static"; // الزام output: export

/* robots.txt — همه‌چیز باز به‌جز پنل‌های اعضا (مسیرهای هش برای ربات معنا ندارد) */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
