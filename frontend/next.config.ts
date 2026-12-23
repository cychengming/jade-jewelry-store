import type { NextConfig } from "next";
import path from "path";

const BACKEND_API_URL =
  process.env.BACKEND_API_URL || "http://127.0.0.1:8080";

const nextConfig: NextConfig = {
  output: "standalone",
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: path.join(__dirname),
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${BACKEND_API_URL}/api/v1/:path*`,
      },
      {
        source: "/api/admin/:path*",
        destination: `${BACKEND_API_URL}/api/admin/:path*`,
      },
      {
        source: "/api/webhooks/:path*",
        destination: `${BACKEND_API_URL}/api/webhooks/:path*`,
      },
    ];
  },
};

export default nextConfig;
