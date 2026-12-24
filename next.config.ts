import type { NextConfig } from "next";

// Netlify provides the site's own address as URL, so it does not have to be typed in.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NETLIFY ? process.env.URL : undefined) ?? "http://localhost:3000";

const config: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: siteUrl },
  poweredByHeader: false,
  // Photos are resized in the browser before upload, so no paid image optimiser is needed.
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default config;
