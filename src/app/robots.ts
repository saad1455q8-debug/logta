import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

const PRIVATE = ["/dashboard", "/admin", "/auth", "/api", "/login", "/signup", "/beta", "/listing/*/whatsapp"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE.flatMap((path) => [path, `/en${path}`]) },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
