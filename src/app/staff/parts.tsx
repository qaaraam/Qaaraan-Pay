import Link from "next/link";
import type { ReactNode } from "react";
import type { GroupState, Tone } from "@/lib/staff-groups";
import { Icon, type IconName } from "./icons";

// Small pieces the staff pages share.

export const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
export const dayTime = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

/** "staff.group_suspended" as "Group suspended". */
export function actionText(action: string) {
  const words = action.split(".").at(-1)!.replaceAll("_", " ");
  return words[0]!.toUpperCase() + words.slice(1);
}

const TONE: Record<Tone, string> = { good: "bg-[#d9f2ea] text-good", bad: "bg-bad-soft text-bad", plain: "bg-soft text-mute" };
export const Pill = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={`inline-block rounded-full px-2.5 py-1 text-sm font-semibold ${TONE[tone]}`}>{children}</span>
);

export const StatePill = ({ state }: { state: GroupState }) =>
  state === "open" ? <Pill tone="good">Open</Pill> : <Pill tone="bad">{state === "removed" ? "Removed" : "Suspended"}</Pill>;

export const PageHead = ({ title, text, children }: { title: string; text?: string; children?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      {text && <p className="mt-1 text-mute">{text}</p>}
    </div>
    {children}
  </div>
);

export const Card = ({ title, action, flush, children }: { title?: string; action?: { href: string; label: string }; flush?: boolean; children: ReactNode }) => (
  <section className="min-w-0 rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(10,13,20,0.05)]">
    {title && (
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
        <h2 className="text-xl font-bold">{title}</h2>
        {action && (
          <Link href={action.href} className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand hover:underline">
            {action.label} <Icon name="next" className="size-4" />
          </Link>
        )}
      </div>
    )}
    <div className={flush ? "" : "grid gap-3 p-4 sm:p-5"}>{children}</div>
  </section>
);

/** One headline number. With a link the whole card can be tapped. */
export function Stat({ href, icon, label, value, note, alert }: { href?: string; icon: IconName; label: string; value: string | number; note?: string; alert?: boolean }) {
  const look = "grid min-w-0 content-start gap-2 rounded-2xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(10,13,20,0.05)] sm:p-5";
  const inside = (
    <>
      <span className="flex items-center gap-2 font-semibold text-mute">
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${alert ? "bg-bad-soft text-bad" : "bg-soft text-brand"}`}><Icon name={icon} /></span>
        <span className="min-w-0 leading-tight">{label}</span>
      </span>
      <span className="text-2xl font-extrabold tracking-tight sm:text-4xl">{value}</span>
      {note && <span className="text-sm text-mute">{note}</span>}
    </>
  );
  return href ? <Link href={href} className={`${look} transition-shadow hover:shadow-lg`}>{inside}</Link> : <div className={look}>{inside}</div>;
}

/** Buttons that choose what a list shows. */
export const Tabs = ({ items }: { items: { href: string; label: string; on: boolean }[] }) => (
  <nav aria-label="Show" className="flex flex-wrap gap-2">
    {items.map((i) => (
      <Link key={i.href} href={i.href} aria-current={i.on ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-full px-3 text-sm font-semibold sm:min-h-11 sm:px-4 sm:text-base ${i.on ? "bg-ink text-white" : "border border-line bg-white hover:bg-soft"}`}>
        {i.label}
      </Link>
    ))}
  </nav>
);

export const Empty = ({ children }: { children: ReactNode }) => <p className="p-5 text-mute">{children}</p>;

export function Pager({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const look = "inline-flex min-h-11 items-center rounded-full border border-line bg-white px-5 font-semibold hover:bg-soft";
  return (
    <nav className="flex items-center gap-3" aria-label="Pages">
      {page > 1 && <a className={look} href={href(page - 1)}>Previous</a>}
      <span className="text-mute">Page {page} of {pages}</span>
      {page < pages && <a className={look} href={href(page + 1)}>Next</a>}
    </nav>
  );
}

export const SearchBox = ({ label, value, keep = {}, to }: { label: string; value: string; keep?: Record<string, string>; to?: string }) => (
  <form action={to} className="flex w-full min-w-0 gap-2 sm:w-auto" role="search">
    {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    <input name="q" aria-label={label} defaultValue={value} placeholder={label} className="min-h-11 min-w-0 flex-1 rounded-full border border-mute/50 bg-white px-4 sm:w-72" />
    <button className="min-h-11 rounded-full bg-ink px-5 font-semibold text-white">Search</button>
  </form>
);
