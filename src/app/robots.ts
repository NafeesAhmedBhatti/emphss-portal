import { SITE_URL } from "@/lib/site-url";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/teacher/", "/api/", "/fees/", "/login", "/verify/"],
      },
    ],
    sitemap: SITE_URL + "/sitemap.xml",
  };
}
