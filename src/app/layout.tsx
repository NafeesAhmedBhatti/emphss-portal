import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";
import { TopProgressBar } from "@/components/TopProgressBar";
import { GlobalNotificationWatcher } from "@/components/NotificationCenter";
import { EmphssAiWidget } from "@/components/EmphssAiWidget";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  variable: "--font-sans",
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
  metadataBase: new URL("https://emphss.vercel.app"),
  title: {
    default: "EMPHSS Bawli | English Medium Public Higher Secondary School",
    template: "%s | EMPHSS Bawli",
  },
  description:
    "Official Digital School Portal of English Medium Public Higher Secondary School (EMPHSS), Bawli, Saaj, Thana Mandi, Rajouri (J&K) — Nursery to Class 12th. Check Exam Results, Digital ID Card, Fee Card, Admissions & Official Notices.",
  keywords: [
    "EMPHSS Bawli",
    "English Medium Public Higher Secondary School Bawli",
    "EMPHSS Saaj Thana Mandi",
    "Rajouri School Portal",
    "JKBOSE School Bawli",
    "EMPHSS Exam Results",
    "EMPHSS Admissions",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://emphss.vercel.app",
    siteName: "EMPHSS Bawli",
    title: "EMPHSS Bawli | English Medium Public Higher Secondary School",
    description:
      "Official School Portal of EMPHSS Bawli (Nursery to Class 12th) — Student ID Cards, Exam Results, Digital Fee Cards, Admissions & Notices.",
    images: [
      {
        url: "https://emphss.vercel.app/emphss-og.jpg",
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "English Medium Public Higher Secondary School, Bawli Campus",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "EMPHSS Bawli | English Medium Public Higher Secondary School",
    description:
      "Official Digital Portal of EMPHSS Bawli (Nursery to Class 12th) — Results, ID Cards, Fee Cards & Admissions.",
    images: ["https://emphss.vercel.app/emphss-og.jpg"],
  },
  manifest: "/manifest.json?v=5",
  appleWebApp: {
    capable: true,
    title: "EMPHSS",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=5", sizes: "any" },
      { url: "/favicon.png?v=5", type: "image/png", sizes: "64x64" },
      { url: "/emphss-crest-192-v3.png?v=5", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.png?v=5",
    apple: [
      {
        url: "/apple-touch-icon-v3.png?v=5",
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
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${inter.variable} h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-[#0F2942] selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "School",
              name: "English Medium Public Higher Secondary School, Bawli",
              alternateName: "EMPHSS Bawli",
              url: "https://emphss.vercel.app",
              logo: "https://emphss.vercel.app/emphss-crest-192-v3.png",
              image: "https://emphss.vercel.app/school-exterior.jpg",
              telephone: "+91-9103214843",
              address: {
                "@type": "PostalAddress",
                streetAddress: "Bawli, Saaj, Thana Mandi",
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
        {children}
        {/* EMPHSS AI Assistant temporarily hidden from portal (files preserved) */}
      </body>
    </html>
  );
}
