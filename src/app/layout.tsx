import type { Metadata } from "next";
import { Poppins, Playfair_Display } from "next/font/google";
import { getPublicSiteConfig } from "@/lib/public-site";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

const serifFont = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getPublicSiteConfig();
  return {
    title: cfg.defaultMetaTitle,
    description: cfg.defaultMetaDescription,
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${serifFont.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Gujarati:wght@400;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen font-sans antialiased text-stone-900 bg-[#FAF8F5]">
        {children}
      </body>
    </html>
  );
}
