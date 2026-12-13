import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { SiteFooter } from "@/components/legal";
import { emailOff } from "@/lib/config";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Qaaraan Pay", template: "%s · Qaaraan Pay" },
  description: "Save together. Everyone in the group sees every payment in and out.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#00463c" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-[16px]">
        {emailOff && (
          <p className="bg-coral px-4 py-2 text-center font-semibold text-ink">
            Test version: emails are switched off. Use test data only.
          </p>
        )}
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
