import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Keep server actions enabled (default in 15, explicit for clarity)
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
