"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Header menu links, with a line under the page you are on. */
export function NavLinks({ links }: { links: (readonly [string, string])[] }) {
  const path = usePathname();
  return links.map(([href, label]) => (
    <Link key={href} href={href} aria-current={!href.includes("#") && path === href ? "page" : undefined}>
      {label}
    </Link>
  ));
}
