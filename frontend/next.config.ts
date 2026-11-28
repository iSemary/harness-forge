import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: [
    "harness-forge.test",
    "*.harness-forge.test",
  ],
};

export default nextConfig;
