import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // Allow the preview-gateway hosts for cross-origin dev assets (/_next/*)
  allowedDevOrigins: ["*.space-z.ai", "*.fcapp.run", "localhost"],
  experimental: {
    serverActions: {
      // Server Actions run behind the preview gateway: origin (preview host)
      // differs from x-forwarded-host (internal gateway host). Allow both.
      allowedOrigins: ["*.space-z.ai", "*.fcapp.run", "localhost:3100"],
    },
  },
};

export default nextConfig;
