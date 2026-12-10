import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { I18nProvider } from "@/components/i18n/i18n-provider";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { Splash, SPLASH_ONCE_SCRIPT } from "@/components/pwa/splash";
import { Toaster } from "@/components/ui/toaster";
import { getDict } from "@/lib/i18n";
import { getPrefs } from "@/lib/i18n/server";
import { LANG_TAGS, THEME_HEX } from "@/lib/prefs";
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

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await getPrefs();
  return {
    // The browser's top bar follows the chosen colour.
    themeColor: THEME_HEX[theme],
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang, theme } = await getPrefs();

  return (
    <html
      lang={LANG_TAGS[lang]}
      data-theme={theme}
      className={`${sans.variable} ${serif.variable} h-full antialiased`}
      // The splash script below may set data-splash before React hydrates.
      suppressHydrationWarning
    >
      <head>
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
