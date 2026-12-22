import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { SiteFooter } from "@/components/legal";
import { emailOff } from "@/lib/config";
import { LangProvider } from "@/i18n/client";
import { somaliOn } from "@/i18n/config";
import { dictFor, getT } from "@/i18n/server";
import "./globals.css";

const appFont = Plus_Jakarta_Sans({ variable: "--font-app", subsets: ["latin"] });
const headingFont = Fraunces({ variable: "--font-heading", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Qaaraan Pay", template: "%s · Qaaraan Pay" },
  description: "Save together. Everyone in the group sees every payment in and out.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b1f4d" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const t = await getT();
  return (
    <html lang={t.lang} className={`${appFont.variable} ${headingFont.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-base">
        <LangProvider lang={t.lang} dict={dictFor(t.lang)} somali={somaliOn()}>
          {emailOff && <p className="bg-coral px-4 py-2 text-center font-semibold text-ink">{t("banner.testMode")}</p>}
          {children}
          <SiteFooter />
        </LangProvider>
      </body>
    </html>
  );
}
