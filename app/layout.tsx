import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Instrument_Serif, Noto_Sans_Devanagari } from "next/font/google";
import { I18nProvider } from "@/components/i18n/i18n-provider";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { Splash, SPLASH_ONCE_SCRIPT } from "@/components/pwa/splash";
import { Toaster } from "@/components/ui/toaster";
import { BRAND_RED, PAPER_DARK } from "@/lib/brand";
import { getDict } from "@/lib/i18n";
import { getPrefs } from "@/lib/i18n/server";
import { LANG_TAGS } from "@/lib/prefs";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Built into Next.js (self-hosted at build time, no runtime request to Google).
const sans = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-instrument-sans",
});
const serif = Instrument_Serif({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-instrument-serif",
});

// Hindi mode: Instrument Sans has no Devanagari, so this is the sans fallback for it.
// Google Fonts has no "UI" cut of Noto Sans Devanagari; this is the same design.
// Not preloaded: its unicode-range means only phones showing Hindi download it.
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: "variable",
  display: "swap",
  preload: false,
  variable: "--font-noto-devanagari",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
const DESCRIPTION = "Roz ka hisaab — ghar ka kharcha, ek jagah.";

export const metadata: Metadata = {
  // Needed so share previews (WhatsApp, Instagram DMs, X, Facebook) get absolute image URLs.
  metadataBase: new URL(SITE_URL),
  title: "Rozmarra",
  description: DESCRIPTION,
  applicationName: "Rozmarra",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  // Share preview text. The images come from app/opengraph-image.jpg and app/twitter-image.jpg.
  openGraph: {
    type: "website",
    siteName: "Rozmarra",
    title: "Rozmarra — roz ka hisaab",
    description: DESCRIPTION,
    locale: "en_IN",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Rozmarra — roz ka hisaab",
    description: DESCRIPTION,
  },
  // iPhone "Add to Home Screen": open full-screen with our name.
  appleWebApp: { capable: true, title: "Rozmarra", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  // The phone's status bar. A theme picked in Settings overrides these (lib/theme.ts).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRAND_RED },
    { media: "(prefers-color-scheme: dark)", color: PAPER_DARK },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang, theme } = await getPrefs();

  return (
    <html
      lang={LANG_TAGS[lang]}
      className={`${sans.variable} ${serif.variable} ${devanagari.variable} h-full antialiased`}
      data-theme-pref={theme}
      // The scripts below set data-theme and data-splash before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_ONCE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Splash tagline={getDict(lang).splash.tagline} />
        <I18nProvider lang={lang}>
          {children}
          <Toaster />
        </I18nProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
