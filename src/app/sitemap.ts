import { SITE_URL } from "@/lib/site-url";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/about", changeFrequency: "monthly", priority: 0.8 },
    { path: "/admissions", changeFrequency: "weekly", priority: 0.9 },
    { path: "/results", changeFrequency: "weekly", priority: 0.9 },
    { path: "/hall-of-fame", changeFrequency: "weekly", priority: 0.8 },
    { path: "/school-life", changeFrequency: "monthly", priority: 0.7 },
    { path: "/principal", changeFrequency: "monthly", priority: 0.7 },
    { path: "/record-office", changeFrequency: "weekly", priority: 0.7 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.8 },
    { path: "/register", changeFrequency: "monthly", priority: 0.7 },
    { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.4 },
  ];

  return routes.map(({ path, changeFrequency, priority }) => ({
    url: SITE_URL + path,
    changeFrequency,
    priority,
  }));
}
