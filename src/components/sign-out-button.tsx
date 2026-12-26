"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

/** `to`: where to go after signing out. */
export function SignOutButton({ to = "/sign-in", label, className = "min-h-11 rounded-lg px-3 py-2 font-semibold text-lime hover:bg-white/10" }: { to?: string; label?: string; className?: string }) {
  const router = useRouter();
  const t = useT();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await authClient.signOut();
        router.replace(to);
        router.refresh();
      }}
    >
      {label ?? t("nav.signOut")}
    </button>
  );
}
