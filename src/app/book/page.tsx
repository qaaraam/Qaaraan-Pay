import type { Metadata } from "next";
import { PublicHeader } from "@/components/public-nav";
import { PageHero } from "@/components/public-sections";
import { getT } from "@/i18n/server";
import { MONTHS_AHEAD } from "@/lib/booking";
import { OPERATOR } from "@/lib/legal";
import { publicPageMetadata } from "@/lib/seo";
import { BookingPicker } from "./booking-picker";

export async function generateMetadata(): Promise<Metadata> {
  return publicPageMetadata("/book");
}

export default async function BookPage() {
  const t = await getT();
  // Written out here because not every browser knows the Somali names. 1 January 2024 was a Monday.
  const names = (count: number, options: Intl.DateTimeFormatOptions, date: (i: number) => number) => {
    const format = new Intl.DateTimeFormat(t.lang === "so" ? "so" : "en-GB", { ...options, timeZone: "UTC" });
    return Array.from({ length: count }, (_, i) => format.format(date(i)));
  };

  return (
    <>
      <PublicHeader />
      <main className="lp">
        <PageHero eyebrow={t("book.eyebrow")} title={t("book.title")} intro={t("book.lead")} />
        <section className="lp-section">
          <div className="lp-wrap">
            <BookingPicker
              calUrl={`https://cal.com/${OPERATOR.calLink}`}
              monthsAhead={MONTHS_AHEAD}
              months={names(12, { month: "long" }, (i) => Date.UTC(2024, i, 1))}
              weekdays={names(7, { weekday: "long" }, (i) => Date.UTC(2024, 0, 1 + i))}
              weekdaysShort={names(7, { weekday: "short" }, (i) => Date.UTC(2024, 0, 1 + i))}
            />
          </div>
        </section>
      </main>
    </>
  );
}
