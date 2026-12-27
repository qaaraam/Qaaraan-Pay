import "server-only";
import { z } from "zod";
import { OPERATOR } from "@/lib/legal";

/**
 * "Book a call": free times and bookings through Cal.com's public API (no key needed).
 * Called from our server, so the browser only ever talks to this site. Cal.com sends the
 * confirmation email with the video link. Which calendar: OPERATOR.calLink in legal.ts.
 */
const API = "https://api.cal.com/v2";
const [username, eventTypeSlug] = OPERATOR.calLink.split("/");

/** How many months ahead people can look, after this one. */
export const MONTHS_AHEAD = 3;

function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const timeZone = z.string().min(1).max(60).refine(isTimeZone);
const monthsOn = z.number().int().min(0).max(MONTHS_AHEAD);
const slotsAnswer = z.object({ data: z.record(z.string(), z.array(z.object({ start: z.string() }))) });

/** Free times by day ("2026-12-28"), each as written by Cal.com in the person's own time zone. */
export type FreeTimes = { month: string; days: Record<string, string[]> };

/** The month `on` months after this one, as "2026-12", in that time zone. */
export function monthAfter(now: Date, on: number, zone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: zone, year: "numeric", month: "numeric" }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return new Date(Date.UTC(get("year"), get("month") - 1 + on, 1)).toISOString().slice(0, 7);
}

/** Null when Cal.com does not answer. */
export async function freeTimes(on: unknown, zone: unknown, now = new Date()): Promise<FreeTimes | null> {
  const input = z.object({ on: monthsOn, zone: timeZone }).safeParse({ on, zone });
  if (!input.success) return null;
  const month = monthAfter(now, input.data.on, input.data.zone);
  // A day either side, because Cal.com reads these dates in UTC. Other months are dropped below.
  const from = new Date(`${month}-01T00:00:00Z`);
  const to = new Date(from);
  from.setUTCDate(0);
  to.setUTCMonth(to.getUTCMonth() + 1, 2);
  const query = new URLSearchParams({
    username,
    eventTypeSlug,
    timeZone: input.data.zone,
    start: from.toISOString().slice(0, 10),
    end: to.toISOString().slice(0, 10),
  });
  try {
    const res = await fetch(`${API}/slots?${query}`, { headers: { "cal-api-version": "2024-09-04" }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const { data } = slotsAnswer.parse(await res.json());
    const days = Object.entries(data).filter(([day, slots]) => day.startsWith(month) && slots.length > 0);
    return { month, days: Object.fromEntries(days.map(([day, slots]) => [day, slots.map((s) => s.start)])) };
  } catch (error) {
    console.error("Cal.com free times:", error instanceof Error ? error.message : "failed");
    return null;
  }
}

const booking = z.object({
  start: z.iso.datetime({ offset: true }),
  timeZone,
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(200).pipe(z.email()),
  notes: z.string().trim().max(1000),
});

/**
 * booked: done. requested: the host must confirm. invalid: name or email. refused: Cal.com said no
 * (mostly: someone else just took the time). unknown: no clear answer, so it may have been booked.
 */
export type BookResult = "booked" | "requested" | "invalid" | "refused" | "unknown";

export async function bookCall(input: unknown): Promise<BookResult> {
  const parsed = booking.safeParse(input);
  if (!parsed.success) return "invalid";
  const { start, name, email, notes } = parsed.data;
  try {
    const res = await fetch(`${API}/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "cal-api-version": "2026-02-25" },
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({
        start: new Date(start).toISOString(),
        username,
        eventTypeSlug,
        attendee: { name, email, timeZone: parsed.data.timeZone, language: "en" },
        ...(notes && { bookingFieldsResponses: { notes } }),
      }),
    });
    if (res.status >= 400 && res.status < 500) {
      console.error("Cal.com booking refused:", res.status);
      return "refused";
    }
    const answer = (await res.json()) as { status?: string; data?: { status?: string } };
    if (!res.ok || answer.status !== "success") throw new Error(`status ${res.status}`);
    return answer.data?.status === "pending" ? "requested" : "booked";
  } catch (error) {
    console.error("Cal.com booking:", error instanceof Error ? error.message : "failed");
    return "unknown";
  }
}
