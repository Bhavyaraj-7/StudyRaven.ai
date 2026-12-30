import type { Metadata, Viewport } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { Suspense } from "react";
import NavProgress from "@/components/layout/NavProgress";
import GridOverlay from "@/components/dev/GridOverlay";
import { HOME_DESCRIPTION, HOME_TITLE } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";
import Track from "@/components/analytics/Track";
import MotionPrefs from "@/components/motion/MotionPrefs";

// Two font files on every page (budget: <= 3 preloaded, <= 120 KB on /).
// Manrope (body and UI) is preloaded; Newsreader (headings, big numbers), a
// bookish serif that suits exam papers, loads without preload. Founder
// update, 4 Dec 2026.
const sans = Manrope({ subsets: ["latin"], display: "swap", variable: "--font-sans" });
const display = Newsreader({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
  // Not preloaded: headings paint at once in a fallback serif, then swap.
  preload: false,
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F7FC" },
    { media: "(prefers-color-scheme: dark)", color: "#080C16" },
  ],
};

// Page titles read "<page> | StudyRavenAI". Pages without their own
// canonical URL get none (a canonical here would point every page at "/").
export const metadata: Metadata = {
  title: { default: HOME_TITLE, template: "%s | StudyRavenAI" },
  description: HOME_DESCRIPTION,
  metadataBase: new URL(SITE.url),
  applicationName: "StudyRavenAI",
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    type: "website",
    siteName: "StudyRavenAI",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Sets .dark before first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="bg-canvas text-ink font-sans antialiased">
        <Track />
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <MotionPrefs>{children}</MotionPrefs>
        <GridOverlay />
      </body>
    </html>
  );
}
