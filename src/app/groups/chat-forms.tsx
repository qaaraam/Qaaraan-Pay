"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { FormState } from "./actions";
import { deleteMessageAction, postMessageAction } from "./chat-actions";

/** Checks for new messages every 10 seconds while the page is open and visible. */
export function ChatRefresher() {
  const router = useRouter();
  useEffect(() => {
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 10_000);
    window.scrollTo({ top: document.body.scrollHeight });
    return () => clearInterval(tick);
  }, [router]);
  return null;
}

export function ChatBox({ groupId, max, to, toName }: { groupId: string; max: number; to: string | null; toName: string }) {
  const t = useT();
  const [text, setText] = useState("");
  const [state, action, pending] = useActionState(async (prev: FormState, data: FormData) => {
    const result = await postMessageAction(prev, data);
    if (result?.ok) setText("");
    return result;
  }, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) window.scrollTo({ top: document.body.scrollHeight });
  }, [state]);
  return (
    <form ref={form} action={action} className="sticky bottom-16 grid gap-2 border-t border-line bg-white py-2 lg:bottom-0">
      <input type="hidden" name="groupId" value={groupId} />
      {to && <input type="hidden" name="to" value={to} />}
      <label className="sr-only" htmlFor="chat-text">
        {t("chat.label")}
      </label>
      <div className="flex items-end gap-2">
        <textarea
          id="chat-text"
          name="text"
          rows={1}
          maxLength={max}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              form.current?.requestSubmit();
            }
          }}
          className="block min-h-11 w-full resize-none rounded-3xl border border-mute/40 bg-soft focus:bg-white px-4 py-2.5 text-base leading-snug [field-sizing:content] max-h-32"
          placeholder={to ? t("chat.writeTo", { name: toName }) : t("chat.placeholder")}
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          aria-label={t("chat.send")}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white disabled:opacity-40"
        >
          <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-current">
            <path d="M3 20l18-8L3 4v6l11 2-11 2z" />
          </svg>
        </button>
      </div>
      {state && !state.ok && <Alert>{state.message}</Alert>}
    </form>
  );
}

export function DeleteMessage({ groupId, messageId, mine, isPrivate }: { groupId: string; messageId: string; mine: boolean; isPrivate: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(deleteMessageAction, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(isPrivate ? t("chat.confirmDeletePrivate") : mine ? t("chat.confirmDelete") : t("chat.confirmRemove"))) e.preventDefault();
      }}
    >
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="messageId" value={messageId} />
      <button type="submit" disabled={pending} className="min-h-8 px-1 text-[0.6875rem] text-mute underline">
        {mine ? t("chat.delete") : t("chat.remove")}
      </button>
      {state && !state.ok && <span className="text-sm text-bad">{state.message}</span>}
    </form>
  );
}
