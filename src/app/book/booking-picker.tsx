"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { BookResult, FreeTimes } from "@/lib/booking";
import { bookCallAction, freeTimesAction } from "./actions";

/** Pick a day, a time, then name and email. Times are in the visitor's own time zone. */
const never = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London";
const PARTS = [
  ["book.morning", 0, 12],
  ["book.afternoon", 12, 17],
  ["book.evening", 17, 24],
] as const;

const hour = (slot: string) => Number(slot.slice(11, 13));
const clock = (slot: string) => `${hour(slot) % 12 || 12}:${slot.slice(14, 16)}${hour(slot) < 12 ? "am" : "pm"}`;
/** 0 is Monday. */
const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

type Names = { months: string[]; weekdays: string[]; weekdaysShort: string[] };

export function BookingPicker({ calUrl, monthsAhead, months, weekdays, weekdaysShort }: Names & { calUrl: string; monthsAhead: number }) {
  const t = useT();
  const zone = useSyncExternalStore(never, browserZone, () => "");
  const [on, setOn] = useState(0);
  const [loaded, setLoaded] = useState<Record<number, FreeTimes>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pickedDay, setPickedDay] = useState("");
  const [slot, setSlot] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<BookResult | null>(null);
  const [email, setEmail] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);

  const current = loaded[on];
  const finished = result === "booked" || result === "requested";

  useEffect(() => {
    if (!zone || current) return;
    let live = true;
    freeTimesAction(on, zone)
      .catch(() => null)
      .then((times) => {
        if (!live) return;
        if (!times) return setFailed(true);
        setLoaded((all) => ({ ...all, [on]: times }));
        // Nothing left in this month: open the next one.
        if (on === 0 && attempt === 0 && Object.keys(times.days).length === 0) setOn(1);
      });
    return () => {
      live = false;
    };
  }, [zone, on, current, attempt]);

  useEffect(() => {
    if (slot) form.current?.scrollIntoView({ block: "nearest" });
  }, [slot]);
  useEffect(() => {
    if (finished) done.current?.scrollIntoView({ block: "center" });
  }, [finished]);

  function go(next: number) {
    setOn(next);
    setFailed(false);
    setPickedDay("");
    setSlot("");
    setResult(null);
    setAttempt((n) => n + 1);
  }

  const dayName = (day: string) => `${weekdays[weekday(day)]} ${Number(day.slice(8, 10))} ${months[Number(day.slice(5, 7)) - 1]}`;
  const zoneNote = t("book.zone", { zone: zone.replace(/_/g, " ") });
  const when = slot && `${dayName(slot.slice(0, 10))}, ${clock(slot)}`;

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const typed = { name: String(data.get("name")), email: String(data.get("email")).trim(), notes: String(data.get("notes")) };
    setSending(true);
    setResult(null);
    const answer = await bookCallAction({ start: slot, timeZone: zone, ...typed }).catch((): BookResult => "unknown");
    setEmail(typed.email);
    setResult(answer);
    setSending(false);
    if (answer === "refused") {
      // Probably just taken: ask Cal.com for the free times again. What was typed stays.
      setLoaded((all) => Object.fromEntries(Object.entries(all).filter(([month]) => Number(month) !== on)));
      setAttempt((n) => n + 1);
    }
  }

  if (finished) {
    return (
      <div ref={done} role="status" className="lp-book lp-book-done">
        <span aria-hidden>✓</span>
        <h2>{t(result === "booked" ? "book.doneTitle" : "book.askedTitle")}</h2>
        <p className="font-bold">{when}</p>
        <p>{zoneNote}</p>
        <p>{t(result === "booked" ? "book.doneText" : "book.askedText", { email })}</p>
      </div>
    );
  }

  const calLink = (
    <a href={calUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline">
      {t("book.onCal")}
    </a>
  );
  const day = current ? (current.days[pickedDay] ? pickedDay : (Object.keys(current.days).sort()[0] ?? "")) : "";
  const lastDay = current ? new Date(Date.UTC(Number(current.month.slice(0, 4)), Number(current.month.slice(5)), 0)).getUTCDate() : 0;

  return (
    <div className="lp-book">
      <div className="lp-book-pick">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h2 aria-live="polite">{current ? `${months[Number(current.month.slice(5)) - 1]} ${current.month.slice(0, 4)}` : t("book.pickDay")}</h2>
            <div className="flex gap-2">
              <button type="button" className="lp-book-arrow" aria-label={t("book.prev")} disabled={on === 0} onClick={() => go(on - 1)}>
                ←
              </button>
              <button type="button" className="lp-book-arrow" aria-label={t("book.next")} disabled={on >= monthsAhead} onClick={() => go(on + 1)}>
                →
              </button>
            </div>
          </div>
          <div className="lp-book-days" aria-busy={!current && !failed}>
            {weekdaysShort.map((name) => (
              <span key={name} aria-hidden>
                {name}
              </span>
            ))}
            {current &&
              Array.from({ length: lastDay }, (_, i) => {
                const date = `${current.month}-${String(i + 1).padStart(2, "0")}`;
                return (
                  <button
                    key={date}
                    type="button"
                    style={i === 0 ? { gridColumnStart: weekday(date) + 1 } : undefined}
                    disabled={!current.days[date]}
                    aria-label={dayName(date)}
                    aria-pressed={date === day}
                    onClick={() => {
                      setPickedDay(date);
                      setSlot("");
                      setResult(null);
                    }}
                  >
                    {i + 1}
                  </button>
                );
              })}
          </div>
        </div>
        <div>
          {failed && !current ? (
            <div role="alert">
              <h2>{t("book.failTitle")}</h2>
              <p>{t("book.failText")}</p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Button
                  type="button"
                  onClick={() => {
                    setFailed(false);
                    setAttempt((n) => n + 1);
                  }}
                >
                  {t("book.again")}
                </Button>
                {calLink}
              </div>
            </div>
          ) : !current ? (
            <p role="status">{t("book.loading")}</p>
          ) : !day ? (
            <p>{t("book.none")}</p>
          ) : (
            <>
              <h2 aria-live="polite">{dayName(day)}</h2>
              <p className="text-mute">{zoneNote}</p>
              {PARTS.map(([label, from, to]) => {
                const slots = current.days[day].filter((s) => hour(s) >= from && hour(s) < to);
                return (
                  slots.length > 0 && (
                    <div key={label} role="group" aria-label={t(label)}>
                      <h3>{t(label)}</h3>
                      <div className="lp-book-times">
                        {slots.map((s) => (
                          <button
                            key={s}
                            type="button"
                            aria-pressed={s === slot}
                            onClick={() => {
                              setSlot(s);
                              setResult(null);
                            }}
                          >
                            {clock(s)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                );
              })}
            </>
          )}
        </div>
      </div>

      {slot && (
        <form ref={form} onSubmit={send} className="lp-book-form">
          <h2>{when}</h2>
          <p className="text-mute">{t("book.kind")}</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label={t("book.name")} name="name" required minLength={2} maxLength={100} autoComplete="name" />
            <Field label={t("book.email")} name="email" type="email" required maxLength={200} autoComplete="email" />
          </div>
          <label className="mt-5 grid gap-1.5 font-semibold">
            {t("book.notes")}
            <textarea name="notes" rows={3} maxLength={1000} className="lp-book-notes" />
          </label>
          <p className="mt-2 text-mute">{t("book.privacy")}</p>
          {result && (
            <div className="mt-4">
              <Alert>{t(result === "refused" ? "book.errTaken" : result === "invalid" ? "book.errDetails" : "book.errUnknown")}</Alert>
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Button disabled={sending}>{t(sending ? "book.sending" : "book.send")}</Button>
            {(result === "refused" || result === "unknown") && calLink}
          </div>
        </form>
      )}
    </div>
  );
}
