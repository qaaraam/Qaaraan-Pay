"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/i18n/client";

export function SignOutButton({ className = "min-h-11 rounded-lg px-3 py-2 font-semibold text-lime hover:bg-white/10" }: { className?: string }) {
  const router = useRouter();
  const t = useT();
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        await authClient.signOut();
        router.replace("/sign-in");
        router.refresh();
      }}
    >
      {t("nav.signOut")}
    </button>
  );
}
