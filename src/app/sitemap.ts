import { SITE_URL } from "@/lib/site-url";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/about",
    "/admissions",
    "/school-life",
    "/principal",
    "/record-office",
    "/contact",
    "/register",
    "/privacy-policy",
  ].map((path) => ({ url: SITE_URL + path }));
}
