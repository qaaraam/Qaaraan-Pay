"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** A small panel over the page (bottom of a phone, middle of a computer), used instead of browser pop-ups. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-0 mt-auto mb-0 w-full max-w-full rounded-t-3xl bg-white p-0 text-ink shadow-2xl backdrop:bg-black/50 sm:m-auto sm:max-w-sm sm:rounded-3xl"
    >
      <div className="grid gap-2 p-4 pb-6">
        <p className="text-center text-sm font-semibold text-mute">{title}</p>
        {children}
      </div>
    </dialog>
  );
}
