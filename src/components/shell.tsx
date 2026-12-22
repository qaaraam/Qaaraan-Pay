"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { LangSwitch } from "@/components/lang-switch";
import { SignOutButton } from "@/components/sign-out-button";
import { Avatar } from "@/components/ui";
import { useT } from "@/i18n/client";
import { Logo } from "@/components/logo";

export type ShellGroup = { id: string; name: string; odayga: boolean; proofs: number };

/** Signed-in layout: a sidebar on computers, and a menu button with the same sidebar on phones. */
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
  const [open, setOpen] = useState(false);
  const groupId = /^\/groups\/([0-9a-f-]{36})/.exec(path)?.[1];
  const current = groups.find((g) => g.id === groupId) ?? (groups.length === 1 ? groups[0] : undefined);
  const here = current ? `/groups/${current.id}` : "";

  // While the phone menu is open, Escape closes it and the page behind stays still.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const item = (href: string, label: string, on: boolean) => (
    <Link
      key={href}
      href={href}
      onClick={() => setOpen(false)}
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
        item(`${here}?view=pay`, t("money.iPaid"), at("pay")),
        item(`${here}?view=members`, t("group.members"), at("members")),
        item(`${here}/chat`, t("group.chat"), path === `${here}/chat`),
        ...(current.odayga
          ? [
              item(`${here}?view=proofs`, t("money.proofsTitle", { n: current.proofs }), at("proofs")),
              item(`${here}?view=upload`, t("money.addStatement"), at("upload")),
              item(`${here}?view=details`, t("group.detailsTitle"), at("details")),
            ]
          : []),
      ]
    : [];

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <header className="flex items-center justify-between gap-3 bg-deep px-4 py-3 text-white lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-label={t("nav.menu")} className="grid size-11 place-items-center rounded-lg text-3xl">
          ☰
        </button>
        <Link href="/" className="flex items-center gap-2 text-xl font-bold">
          <Logo size={32} />
          <span className="max-[439px]:sr-only">Qaaraan Pay</span>
        </Link>
        <div className="flex items-center gap-2">
          <LangSwitch />
          <Link href="/account" aria-label={t("nav.account")} className="rounded-full">
            <Avatar name={name} image={image} size={40} />
          </Link>
        </div>
      </header>

      {open && <div aria-hidden onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-black/60 lg:hidden" />}

      <aside
        className={`${open ? "fixed inset-y-0 left-0 z-40 flex w-4/5 max-w-xs" : "hidden"} flex-col gap-5 overflow-y-auto bg-deep p-4 text-white lg:sticky lg:top-0 lg:z-auto lg:flex lg:h-screen lg:w-72 lg:max-w-none lg:shrink-0`}
      >
        <div className="flex items-center justify-between">
          <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 text-2xl font-bold">
            <Logo size={32} />
            Qaaraan Pay
          </Link>
          <button type="button" onClick={() => setOpen(false)} aria-label={t("nav.closeMenu")} className="grid size-11 place-items-center rounded-lg text-2xl lg:hidden">
            ✕
          </button>
        </div>
        <div className="flex items-center gap-3 px-3">
          <span className="rounded-full ring-2 ring-lime">
            <Avatar name={name} image={image} size={44} />
          </span>
          <p className="font-semibold break-words">{name}</p>
        </div>
        <div className="hidden px-3 lg:block">
          <LangSwitch />
        </div>
        {current && (
          <nav className="grid gap-1">
            <p className="px-3 text-sm text-lime break-words">{current.name}</p>
            {groupLinks}
          </nav>
        )}
        <nav className="mt-auto grid gap-1 border-t border-white/20 pt-3">
          {groups.length > 1 && groups.map((g) => item(`/groups/${g.id}`, g.name, false))}
          {item("/", t("nav.website"), false)}
          {item("/account", t("nav.account"), path === "/account")}
          {item("/account/security", t("nav.security"), path === "/account/security")}
          {staff && item("/staff", t("nav.staff"), path.startsWith("/staff"))}
          <SignOutButton className="flex min-h-12 items-center rounded-xl px-3 text-lg text-white hover:bg-white/10" />
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
