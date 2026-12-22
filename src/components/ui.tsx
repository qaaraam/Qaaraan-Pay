import Link from "next/link";
import { LangSwitch } from "@/components/lang-switch";
import type { ComponentProps, ReactNode } from "react";
import { Logo } from "@/components/logo";

// Small shared building blocks. 44px+ touch targets, 16px inputs (no zoom on iPhone).

export function Button({ variant = "main", className = "", ...props }: ComponentProps<"button"> & { variant?: "main" | "plain" | "danger" }) {
  const look = {
    main: "bg-brand text-white hover:bg-brand-2",
    plain: "border border-line bg-white text-ink hover:bg-soft",
    danger: "bg-bad text-white hover:opacity-90",
  }[variant];
  return (
    <button
      className={`min-h-12 rounded-full px-6 py-2 font-bold disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
      {...props}
    />
  );
}

export function ButtonLink({ variant = "main", className = "", ...props }: ComponentProps<typeof Link> & { variant?: "main" | "plain" }) {
  const look = variant === "main" ? "bg-brand text-white hover:bg-brand-2" : "border border-line bg-white text-ink hover:bg-soft";
  return <Link className={`inline-flex min-h-12 items-center justify-center rounded-full px-6 py-2 text-center font-bold ${look} ${className}`} {...props} />;
}

export function Field({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="block font-semibold">
      {label}
      <input
        className="mt-1.5 block min-h-12 w-full rounded-3xl border border-mute/40 bg-soft focus:bg-white px-4 text-base font-normal"
        {...props}
      />
      {hint && <span className="mt-1 block text-sm font-normal text-mute">{hint}</span>}
    </label>
  );
}

/** A small round photo, or the person's initials when they have none. Works in server or client components. */
export function Avatar({ name, image, size = 40 }: { name: string; image?: string | null; size?: number }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- a data: URL, not a remote image Next can optimise
    return (
      <img
        src={image}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "?";
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-deep font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initials}
    </span>
  );
}

export function Alert({ tone = "bad", children }: { tone?: "bad" | "good" | "info"; children: ReactNode }) {
  const look = { bad: "bg-bad-soft text-bad", good: "bg-lime text-ink", info: "bg-soft text-ink" }[tone];
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={`rounded-lg px-4 py-3 ${look}`}>
      {children}
    </p>
  );
}

export function AuthShell({ title, children, foot }: { title: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col bg-soft">
      <div className="bg-deep px-4 pt-4 pb-16 text-white">
        <div className="mx-auto w-full max-w-md">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2 text-xl font-bold">
              <Logo size={32} />
              Qaaraan Pay
            </Link>
            <LangSwitch />
          </div>
          <h1 className="mt-8 text-3xl leading-tight font-bold break-words">{title}</h1>
        </div>
      </div>
      <div className="mx-auto -mt-8 w-full max-w-md px-4 pb-10">
        <div className="rounded-3xl bg-white p-6 shadow-lg sm:p-8">{children}</div>
        {foot && <div className="mt-6 text-center font-semibold [&_a]:underline">{foot}</div>}
      </div>
    </main>
  );
}

export function AppShell({ children, nav }: { children: ReactNode; nav: ReactNode }) {
  return (
    <>
      <header className="bg-deep text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/account" className="flex items-center gap-2 text-xl font-bold">
            <Logo size={32} />
            Qaaraan Pay
          </Link>
          <nav className="flex flex-wrap items-center gap-1">{nav}</nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}

export function NavLink(props: ComponentProps<typeof Link>) {
  return <Link className="rounded-lg px-3 py-2 font-semibold text-lime hover:bg-white/10" {...props} />;
}

/** Only same-site paths, so a link can never send someone to another website after sign-in. */
export function safeNext(next: string | string[] | undefined, fallback = "/account") {
  const value = Array.isArray(next) ? next[0] : next;
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : fallback;
}
