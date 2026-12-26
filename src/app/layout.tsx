import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { InstallBanner } from "@/components/install-app";
import { SiteFooter } from "@/components/legal";
import { PublicOnly } from "@/components/public-only";
import { emailOff } from "@/lib/config";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { LangProvider } from "@/i18n/client";
import { somaliOn } from "@/i18n/config";
import { dictFor, getT } from "@/i18n/server";
import "./globals.css";

const appFont = DM_Sans({ variable: "--font-app", subsets: ["latin"] });

// Every page is hidden from search engines unless it says otherwise. Only the public pages
// (home, about, help, privacy, terms) may be listed, through publicPageMetadata in src/lib/seo.ts.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: { default: SITE_NAME, template: "%s · Qaaraan Pay" },
  description: "Save together. Everyone in the group sees every payment in and out.",
  robots: { index: false, follow: false },
  // iPhone: open full screen from the home screen, with the name under the icon.
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b1f4d" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const t = await getT();
  return (
    <html lang={t.lang} className={`${appFont.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-base">
        <LangProvider lang={t.lang} dict={dictFor(t.lang)} somali={somaliOn()}>
          {emailOff && <p className="bg-coral px-4 py-1 text-center text-xs font-semibold text-ink sm:text-sm">{t("banner.testMode")}</p>}
          <InstallBanner />
          {children}
          <PublicOnly>
            <SiteFooter />
          </PublicOnly>
        </LangProvider>
      </body>
    </html>
  );
}
