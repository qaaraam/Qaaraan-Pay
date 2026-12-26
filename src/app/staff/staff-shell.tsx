"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";
import type { PlatformRole } from "@/lib/roles";
import { Icon, type IconName } from "./icons";

/** Each role has its own colour and title, so nobody mistakes one dashboard for another. */
const BADGE: Record<PlatformRole, string> = {
  SUPER_ADMIN: "bg-coral text-ink",
  ADMIN: "bg-brand text-white",
  SUPPORT: "bg-good text-white",
  CUSTOM: "bg-[#6d28d9] text-white",
  USER: "bg-soft text-ink",
};

export type StaffLink = { href: string; label: string; icon: IconName; section: string; /** Its short name in the bar at the bottom of a phone. */ bar?: string };

/**
 * The staff screens' own frame: a white icon menu on the left (computers) or behind the Menu button
 * (phones and tablets), where the main pages are in a bar at the bottom and the menu holds the rest. It never shows anyone's groups: those are in the ordinary, navy-blue app.
 */
export function StaffShell({ role, title, email, links, children }: { role: PlatformRole; title: string; email: string; links: StaffLink[]; children: ReactNode }) {
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const on = (href: string) => (href === "/staff" ? path === href : path.startsWith(href));
  const bar = links.filter((l) => l.bar);
  const badge = <span className={`w-fit rounded-full px-3 py-1 text-sm font-bold ${BADGE[role]}`}>{title}</span>;

  const menu = (links: StaffLink[]) => (
    <>
      <nav aria-label="Staff menu" className="grid gap-5">
        {[...new Set(links.map((l) => l.section))].map((section) => (
          <div key={section} className="grid gap-1">
            <p className="px-3 text-xs font-bold tracking-wide text-mute uppercase">{section}</p>
            {links.filter((l) => l.section === section).map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => drawer.current?.close()}
                aria-current={on(l.href) ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold ${on(l.href) ? "bg-ink text-white" : "text-ink hover:bg-soft"}`}
              >
                <Icon name={l.icon} />
                {l.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-auto grid gap-1 border-t border-line pt-3">
        <p className="px-3 text-sm break-all text-mute">{email}</p>
        <Link href="/account" className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-soft">
          <Icon name="back" />
          My own account
        </Link>
        <SignOutButton className="flex min-h-11 w-full items-center rounded-xl px-3 font-semibold text-mute hover:bg-soft" />
      </div>
    </>
  );

  return (
    <div data-app className="flex min-h-dvh flex-1 flex-col bg-soft lg:flex-row">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white px-4 py-2 lg:hidden">
        <button type="button" onClick={() => drawer.current?.showModal()} className="-ms-2 flex min-h-11 items-center gap-2 rounded-xl px-2 font-bold hover:bg-soft">
          <Icon name="menu" className="size-6" />
          Menu
        </button>
        <span className="ms-auto">{badge}</span>
        <Link href="/staff" aria-label="Staff home"><Logo size={32} /></Link>
      </header>
      <dialog ref={drawer} aria-label="Menu" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-white p-0 backdrop:bg-ink/50 lg:hidden">
        <div className="flex min-h-full flex-col gap-5 p-4">
          <div className="flex items-center justify-between">
            {badge}
            <button type="button" aria-label="Close menu" onClick={() => drawer.current?.close()} className="grid size-11 place-items-center rounded-xl hover:bg-soft">
              <Icon name="close" />
            </button>
          </div>
          {menu(links.filter((l) => !l.bar))}
        </div>
      </dialog>

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 overflow-y-auto border-e border-line bg-white p-4 lg:flex">
        <Link href="/staff" className="flex items-center gap-3 px-2">
          <Logo size={40} />
          <span className="grid gap-1">
            <span className="text-lg leading-tight font-extrabold">Qaaraan Pay</span>
            {badge}
          </span>
        </Link>
        {menu(links)}
      </aside>

      <main className="min-w-0 flex-1 overflow-x-clip px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
        <div className="mx-auto w-full max-w-7xl">{children}</div>
      </main>

      <nav aria-label="Main pages" className="fixed inset-x-0 bottom-0 z-20 flex h-16 border-t border-line bg-white lg:hidden">
        {bar.map((l) => (
          <Link key={l.href} href={l.href} aria-current={on(l.href) ? "page" : undefined} className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold ${on(l.href) ? "text-brand" : "text-mute"}`}>
            <span className={`grid h-7 w-12 place-items-center rounded-full ${on(l.href) ? "bg-soft" : ""}`}><Icon name={l.icon} className="size-6" /></span>
            {l.bar}
          </Link>
        ))}
      </nav>
    </div>
  );
}
