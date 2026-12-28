import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";

const DEFAULT_OG_IMAGE = {
  url: "/emphss-og.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "EMPHSS School — English Medium Public Higher Secondary School, Bawli Campus",
};

interface PublicPageMetaOptions {
  /** Exact route path starting with "/", e.g. "/" or "/about" */
  path: string;
  /** Short page title; template in RootLayout appends " | EMPHSS Bawli" unless absoluteTitle is true */
  title: string;
  description: string;
  /** Set true on homepage where title already contains the full brand name */
  absoluteTitle?: boolean;
  keywords?: string[];
  noindex?: boolean;
}

/**
 * Builds consistent, self-referencing canonical, OpenGraph, and Twitter metadata
 * for EMPHSS public routes so Next.js never synthesizes "/index" canonicals or
 * drops og:image during shallow metadata merges.
 */
export function createPageMetadata({
  path,
  title,
  description,
  absoluteTitle = false,
  keywords,
  noindex = false,
}: PublicPageMetaOptions): Metadata {
  const normalizedPath = path === "/" ? "/" : `/${path.replace(/^\/+/, "")}`;
  const canonicalUrl =
    normalizedPath === "/" ? `${SITE_URL}/` : `${SITE_URL}${normalizedPath}`;
  const socialTitle = absoluteTitle ? title : `${title} | EMPHSS Bawli`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(keywords ? { keywords } : {}),
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "en_IN",
      url: canonicalUrl,
      siteName: "EMPHSS Bawli",
      title: socialTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: ["/emphss-og.jpg"],
    },
  };
}
