import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Familjen_Grotesk, Noto_Sans_Devanagari } from "next/font/google";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { usingTestData } from "@/lib/env";
import "./globals.css";

const heading = Familjen_Grotesk({ subsets: ["latin"], weight: "600", variable: "--font-heading" });
const body = Atkinson_Hyperlegible_Next({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-body" });
const code = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], weight: "400", variable: "--font-code" });
// Not preloaded, so the browser only fetches it when Hindi text is on the page.
const hindi = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "600"], variable: "--font-hindi", preload: false });

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "chalkseek.vercel.app";
const description = "Ask about MIT's 6.034 AI course. Get a short answer, with every sentence linked to the second it was said.";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${host}`),
  title: { default: "ChalkSeek: find the moment it was explained", template: "%s | ChalkSeek" },
  description,
  openGraph: { title: "ChalkSeek", description, type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} ${code.variable} ${hindi.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50">Skip to content</a>
        {usingTestData() && (
          <p className="bg-ink px-4 py-1 text-center text-sm text-surface">Test data. Nothing on this page comes from a real lecture.</p>
        )}
        <Header />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
