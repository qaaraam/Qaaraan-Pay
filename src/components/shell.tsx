"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode, type TouchEvent } from "react";
import { hasUnsent, ownsSwipe, swipeStep, type Point } from "@/components/swipe";
import { LangSwitch } from "@/components/lang-switch";
import { SignOutButton } from "@/components/sign-out-button";
import { Avatar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { Logo } from "@/components/logo";

export type ShellGroup = { id: string; name: string; odayga: boolean; proofs: number };

/** Signed-in layout: a sidebar on computers; a bottom bar and the Home page on phones. */
export function Shell({
  name,
  image,
  staff,
  groups,
  children,
}: {
  name: string;
  image: string | null;
  staff: boolean;
  groups: ShellGroup[];
  children: ReactNode;
}) {
  const t = useT();
  const path = usePathname();
  const view = useSearchParams().get("view");
  const router = useRouter();
  const touch = useRef<Point | null>(null);
  const [moving, startMove] = useTransition();
  const [going, setGoing] = useState("");
  const groupId = /^\/groups\/([0-9a-f-]{36})/.exec(path)?.[1];
  const current = groups.find((g) => g.id === groupId) ?? (groups.length === 1 ? groups[0] : undefined);
  const here = current ? `/groups/${current.id}` : "";

  const item = (href: string, label: string, on: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex min-h-12 items-center rounded-xl px-3 text-lg break-words ${on ? "bg-lime font-bold text-ink" : "text-white hover:bg-white/10"}`}
    >
      {label}
    </Link>
  );
  const at = (v: string | null) => path === here && view === v;

  const groupLinks = current
    ? [
        item(here, t("nav.home"), at(null)),
        item(`${here}?view=statement`, t("money.statement"), at("statement")),
        item(`${here}?view=report`, t("report.title"), at("report")),
        item(`${here}?view=pay`, t("money.iPaid"), at("pay")),
        item(`${here}?view=members`, t("group.members"), at("members")),
        item(`${here}/chat`, t("group.chat"), path === `${here}/chat`),
        ...(current.odayga
          ? [
              // Only when a member is waiting for an answer: "(0)" is just clutter.
              ...(current.proofs > 0 ? [item(`${here}?view=proofs`, t("money.proofsTitle", { n: current.proofs }), at("proofs"))] : []),
              item(`${here}?view=out`, t("money.recordOut"), at("out")),
              item(`${here}?view=upload`, t("money.addStatement"), at("upload")),
            ]
          : []),
      ]
    : [];

  // Phone tab bar: the main pages. Account is the photo in the header; the rest are buttons on Home.
  // Members also get "I paid in". The odayga's waiting proofs are a red button on Home, only while there are any.
  const tabs = [
    { href: here || "/account", label: t("nav.home"), on: current ? at(null) : false, icon: "M4 11l8-7 8 7v9h-5v-6H9v6H4z" },
    ...(current
      ? [
          { href: `${here}?view=statement`, label: t("money.statement"), on: at("statement"), icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" },
          { href: `${here}/chat`, label: t("group.chat"), on: path === `${here}/chat`, icon: "M4 5h16v11H9l-5 4z" },
          { href: `${here}?view=members`, label: t("group.members"), on: at("members"), icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.8c2.2.6 3.5 2.4 3.5 5.2" },
          ...(current.odayga
            ? []
            : [{ href: `${here}?view=pay`, label: t("money.iPaid"), on: at("pay"), icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v8M8 12h8" }]),
        ]
      : []),
  ];

  const tabAt = tabs.findIndex((tab) => tab.on);
  const before = tabs[tabAt - 1]?.href;
  const after = tabs[tabAt + 1]?.href;
  useEffect(() => {
    if (tabAt < 0 || window.innerWidth >= 1024) return;
    if (before) router.prefetch(before);
    if (after) router.prefetch(after);
  }, [router, tabAt, before, after]);

  // Swiping moves along the tab bar, in the same order, on phones only (where the bar shows).
  const onTouchStart = (e: TouchEvent<HTMLElement>) => {
    const p = e.touches[0];
    touch.current =
      e.touches.length === 1 && p && !ownsSwipe(e.target as Element, e.currentTarget)
        ? { x: p.clientX, y: p.clientY, at: e.timeStamp }
        : null;
  };
  const onTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touch.current;
    const p = e.changedTouches[0];
    touch.current = null;
    if (!start || !p || window.innerWidth >= 1024 || path.startsWith("/account/")) return;
    const step = swipeStep(start, { x: p.clientX, y: p.clientY, at: e.timeStamp }, window.innerWidth);
    const from = tabs.findIndex((tab) => tab.on);
    const next = tabs[from + step];
    if (!step || from < 0 || !next || hasUnsent(e.currentTarget)) return;
    setGoing(next.href);
    startMove(() => router.push(next.href));
  };

  return (
    <div data-app className="flex flex-1 flex-col lg:flex-row">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-deep px-3 py-1.5 text-white lg:hidden [&_form_button]:min-h-9">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold">
          <Logo size={32} />
          <span className="max-[359px]:sr-only">Qaaraan Pay</span>
        </Link>
        <div className="flex items-center gap-2">
          <LangSwitch />
          <Link href="/account" aria-label={t("nav.account")} className="rounded-full">
            <Avatar name={name} image={image} size={34} />
          </Link>
        </div>
      </header>

      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col gap-5 overflow-y-auto bg-deep p-4 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2 px-3 text-2xl font-bold">
          <Logo size={32} />
          Qaaraan Pay
        </Link>
        <div className="flex items-center gap-3 px-3">
          <span className="rounded-full ring-2 ring-lime">
            <Avatar name={name} image={image} size={44} />
          </span>
          <p className="font-semibold break-words">{name}</p>
        </div>
        <div className="px-3">
          <LangSwitch />
        </div>
        {current && (
          <nav className="grid gap-1">
            <p className="px-3 text-sm text-lime break-words">
              {current.name}
              <span className="block font-bold text-white">{current.odayga ? t("dash.headTitle") : t("dash.memberTitle")}</span>
            </p>
            {groupLinks}
          </nav>
        )}
        <nav className="mt-auto grid gap-1 border-t border-white/20 pt-3">
          {groups.length > 1 && groups.map((g) => item(`/groups/${g.id}`, g.name, false))}
          {item("/", t("nav.website"), false)}
          {item("/help", t("nav.help"), false)}
          {item("/account/feedback", t("nav.feedback"), path === "/account/feedback")}
          {item("/account", t("nav.account"), path === "/account")}
          {item("/account/security", t("nav.security"), path === "/account/security")}
          {staff && item("/staff", t("nav.staff"), path.startsWith("/staff"))}
          <SignOutButton className="flex min-h-12 items-center rounded-xl px-3 text-lg text-white hover:bg-white/10" />
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={() => (touch.current = null)}
          aria-busy={moving}
          className={`mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 transition-opacity lg:px-8 lg:py-8 ${moving ? "opacity-40" : ""}`}
        >
          {children}
          {/* Phones have no side menu. Not in the chat (its typing box is at the bottom) or on Account, which has its own buttons. */}
          {!path.endsWith("/chat") && path !== "/account" && path !== "/account/feedback" && (
            <nav className="mt-8 flex flex-wrap justify-center gap-x-6 text-mute lg:hidden">
              <Link href="/help" className="inline-flex min-h-11 items-center underline">{t("nav.help")}</Link>
              <Link href={`/account/feedback?from=${encodeURIComponent(path + (view ? `?view=${view}` : ""))}`} className="inline-flex min-h-11 items-center underline">{t("nav.feedback")}</Link>
            </nav>
          )}
        </main>
      </div>

      {tabs.length > 1 && <nav aria-label={t("nav.menu")} className="fixed inset-x-0 bottom-0 z-20 flex h-16 border-t border-line bg-white shadow-[0_-8px_20px_-16px_rgba(11,31,77,0.5)] lg:hidden">
        {tabs.map((raw) => {
          // The bar moves to the new page as soon as the finger does, before the page has arrived.
          const tab = moving ? { ...raw, on: raw.href === going } : raw;
          return (
          <Link
            key={tab.label}
            href={tab.href}
            aria-current={tab.on ? "page" : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-xs font-semibold max-[359px]:text-[0.625rem] ${tab.on ? "text-brand" : "text-mute"}`}
          >
            <span className={`grid h-7 w-12 place-items-center rounded-full ${tab.on ? "bg-lime" : ""}`}>
              <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-none stroke-current stroke-[1.8]" strokeLinecap="round" strokeLinejoin="round">
                <path d={tab.icon} />
              </svg>
            </span>
            <span className="max-w-full truncate">{tab.label}</span>
          </Link>
          );
        })}
      </nav>}
    </div>
  );
}
