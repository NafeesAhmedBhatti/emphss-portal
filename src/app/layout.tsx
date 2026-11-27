import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";
import { TopProgressBar } from "@/components/TopProgressBar";
import { GlobalNotificationWatcher } from "@/components/NotificationCenter";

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

export const metadata: Metadata = {
  title: "EMPHSS Bawli | English Medium Public Higher Secondary School",
  description:
    "Official Student & Staff Portal of English Medium Public Higher Secondary School, Bawli (Nursery to 12th).",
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
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <GlobalNotificationWatcher />
        {children}
      </body>
    </html>
  );
}
