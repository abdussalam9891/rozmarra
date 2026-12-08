import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { I18nProvider } from "@/components/i18n/i18n-provider";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { Toaster } from "@/components/ui/toaster";
import { getPrefs } from "@/lib/i18n/server";
import { THEME_HEX } from "@/lib/prefs";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Rozmarra",
  description: "Roz ka hisaab — ghar ka kharcha, ek jagah.",
  applicationName: "Rozmarra",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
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
      lang="en-IN"
      data-theme={theme}
      className={`${geistSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <I18nProvider lang={lang}>
          {children}
          <Toaster />
        </I18nProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
