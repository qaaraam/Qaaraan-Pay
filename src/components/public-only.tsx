"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Shows its children on public pages only, not inside the signed-in app. */
export function PublicOnly({ children }: { children: ReactNode }) {
  return /^\/(account|groups|staff)(\/|$)/.test(usePathname()) ? null : children;
}
