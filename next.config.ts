import type { NextConfig } from "next";

const shortsFixture = process.env.SHORTS_FIXTURE === "1";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  ...(process.env.STATIC_EXPORT === "1" && { output: "export" }),
  ...(shortsFixture && {
    distDir: ".next-shorts",
    turbopack: {
      resolveAlias: { "@/data/portfolio": "./tests/fixtures/shorts/portfolio.ts" },
    },
  }),
};

export default nextConfig;
