import type { NextConfig } from "next";

// BUILD_STANDALONE=1 (scripts/package-cpanel.sh) makes a self-contained server for cPanel hosting.
// Render keeps the normal build and `next start`.
const standalone = process.env.BUILD_STANDALONE === "1";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const, images: { unoptimized: true } } : {}),
  // Authenticated pages are rendered per request from the session cookie.
  cacheComponents: false,
  poweredByHeader: false,
  // The app reads db/schema.sql at runtime; make sure serverless bundles (Vercel) include it.
  outputFileTracingIncludes: { "/**": ["./db/schema.sql"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
