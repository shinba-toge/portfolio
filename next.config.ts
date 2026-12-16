import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  ...(process.env.STATIC_EXPORT === "1" && { output: "export" }),
};

export default nextConfig;
