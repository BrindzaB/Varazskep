import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Varázskép – Egyedi ajándékok",
  description:
    "Egyedi nyomtatott pólók és bögrék tervezése és rendelése. Tervezze meg saját ajándékát!",
  // "./" resolves to each page's own path, so every page names itself as the canonical
  // URL (query strings such as ?category= collapse onto it). Pages may override.
  alternates: { canonical: "./" },
  // Link previews (Facebook, Messenger, Viber...). The image comes from
  // app/opengraph-image.png; product pages set their own photo.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "hu_HU",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hu">
      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}

