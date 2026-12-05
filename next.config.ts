import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // خروجی استاتیک — پوشهٔ out/ را می‌توان روی هر هاست استاتیک گذاشت
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
