import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  allowedDevOrigins: ["fifth-combination-consequently-initiated.trycloudflare.com"],
  output: "standalone",
  experimental: {
    agentUpgrade: "security",
  },
  poweredByHeader: false,
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=()" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default nextConfig;
