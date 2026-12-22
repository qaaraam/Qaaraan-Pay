"use client";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Alert, Button } from "@/components/ui";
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

export function ChatBox({ groupId, max }: { groupId: string; max: number }) {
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
    <form ref={form} action={action} className="sticky bottom-16 grid gap-2 border-t border-line bg-white py-3 lg:bottom-0">
      <input type="hidden" name="groupId" value={groupId} />
      <label className="sr-only" htmlFor="chat-text">
        {t("chat.label")}
      </label>
      <div className="flex items-end gap-2">
        <textarea
          id="chat-text"
          name="text"
          rows={2}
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
          className="block min-h-12 w-full rounded-3xl border border-mute/40 bg-soft focus:bg-white px-4 py-3 text-base"
          placeholder={t("chat.placeholder")}
        />
        <Button type="submit" disabled={pending || !text.trim()} className="min-h-12 shrink-0 rounded-full px-5 font-semibold">
          {pending ? "…" : t("chat.send")}
        </Button>
      </div>
      {state && !state.ok && <Alert>{state.message}</Alert>}
    </form>
  );
}

export function DeleteMessage({ groupId, messageId, mine }: { groupId: string; messageId: string; mine: boolean }) {
  const t = useT();
  const [state, action, pending] = useActionState(deleteMessageAction, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(mine ? t("chat.confirmDelete") : t("chat.confirmRemove"))) e.preventDefault();
      }}
    >
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="messageId" value={messageId} />
      <button type="submit" disabled={pending} className="min-h-11 px-2 text-sm text-mute underline">
        {mine ? t("chat.delete") : t("chat.remove")}
      </button>
      {state && !state.ok && <span className="text-sm text-bad">{state.message}</span>}
    </form>
  );
}
