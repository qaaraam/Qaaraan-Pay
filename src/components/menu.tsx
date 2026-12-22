"use client";

/** The phone menu. Closes itself when a link in it is tapped. */
export function Menu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details
      className="lp-menu"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a")) e.currentTarget.open = false;
      }}
    >
      <summary aria-label={label}>☰</summary>
      <nav>{children}</nav>
    </details>
  );
}
