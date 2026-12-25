import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/auth", "/api", "/login", "/signup", "/listing/*/whatsapp"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
