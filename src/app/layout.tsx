import { SITE_URL } from "@/lib/site-url";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";
import { TopProgressBar } from "@/components/TopProgressBar";
import { GlobalNotificationWatcher } from "@/components/NotificationCenter";
import { NumberInputScrollGuard } from "@/components/NumberInputScrollGuard";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0F2942",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "EMPHSS School | English Medium Public Higher Secondary School, Bawli",
    template: "%s | EMPHSS Bawli",
  },
  description:
    "Official Website & Digital School Portal of EMPHSS School — English Medium Public Higher Secondary School, Bawli (EMPHSS Bawli, Rajouri, J&K). Nursery to Class 12th JKBOSE. Check Exam Results, Digital ID Cards, Fee Cards, Admissions & Official Notices.",
  keywords: [
    "EMPHSS",
    "EMPHSS School",
    "EMPHSS Bawli",
    "EMPHSS Bawli School",
    "EMP HSS",
    "EMP HSS Bawli",
    "EMPHSS.in",
    "English Medium Public Higher Secondary School",
    "English Medium Public Higher Secondary School Bawli",
    "JKBOSE School Bawli",
    "Rajouri School Portal",
    "EMPHSS Exam Results",
    "EMPHSS Admissions",
    "EMPHSS Hall of Fame",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "EMPHSS Bawli",
    title: "EMPHSS School | English Medium Public Higher Secondary School, Bawli",
    description:
      "Official School Portal of EMPHSS School (EMPHSS Bawli — Nursery to Class 12th) — Student ID Cards, Exam Results, Digital Fee Cards, Admissions & Notices.",
    images: [
      {
        url: "/emphss-og.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "EMPHSS School — English Medium Public Higher Secondary School, Bawli Campus",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "EMPHSS School | English Medium Public Higher Secondary School, Bawli",
    description:
      "Official Digital Portal of EMPHSS School (EMPHSS Bawli, Nursery to Class 12th) — Results, ID Cards, Fee Cards & Admissions.",
    images: ["/emphss-og.jpg"],
  },
  manifest: "/manifest.json?v=5",
  appleWebApp: {
    capable: true,
    title: "EMPHSS",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { url: "/emphss-crest-192-v3.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      {
        url: "/apple-touch-icon-v3.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-[#0F2942] selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "School",
              name: "English Medium Public Higher Secondary School, Bawli",
              alternateName: [
                "EMPHSS",
                "EMPHSS School",
                "EMPHSS Bawli",
                "EMPHSS Bawli School",
                "EMP HSS",
                "English Medium Public Higher Secondary School",
              ],
              description:
                "Official School Portal of EMPHSS School (English Medium Public Higher Secondary School, Bawli) — Nursery to Class 12th.",
              url: SITE_URL,
              logo: SITE_URL + "/emphss-crest-192-v3.png",
              image: SITE_URL + "/school-exterior.jpg",
              telephone: "+91-9103214843",
              address: {
                "@type": "PostalAddress",
                streetAddress: "Bawli",
                addressLocality: "Rajouri",
                addressRegion: "Jammu and Kashmir",
                addressCountry: "IN",
              },
            }),
          }}
        />
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <GlobalNotificationWatcher />
        <NumberInputScrollGuard />
        {children}
        {/* EMPHSS AI Assistant temporarily hidden from portal (files preserved) */}
      </body>
    </html>
  );
}
