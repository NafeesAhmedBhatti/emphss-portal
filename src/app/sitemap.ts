import { SITE_URL } from "@/lib/site-url";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  // Only include genuinely indexable public school pages (never include
  // X-Robots-Tag: noindex routes like /results, /hall-of-fame, /student,
  // or /quiz-leaderboard, which would trigger Search Console sitemap errors).
  const routes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/about", changeFrequency: "monthly", priority: 0.9 },
    { path: "/admissions", changeFrequency: "weekly", priority: 0.9 },
    { path: "/school-life", changeFrequency: "monthly", priority: 0.8 },
    { path: "/principal", changeFrequency: "monthly", priority: 0.8 },
    { path: "/record-office", changeFrequency: "weekly", priority: 0.7 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.8 },
    { path: "/register", changeFrequency: "monthly", priority: 0.7 },
    { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.4 },
  ];

  const lastModified = new Date();

  return routes.map(({ path, changeFrequency, priority }) => ({
    url: path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }));
}
