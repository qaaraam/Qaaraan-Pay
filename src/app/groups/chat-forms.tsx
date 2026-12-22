"use client";
import { useRouter } from "next/navigation";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Sheet } from "@/components/sheet";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { FormState } from "./actions";
import { deleteMessageAction, editMessageAction, postMessageAction } from "./chat-actions";

/** Checks for new messages when the page opens and then every 10 seconds while it is visible. */
export function ChatRefresher({ toEnd = true }: { toEnd?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    router.refresh();
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 10_000);
    if (toEnd) window.scrollTo({ top: document.body.scrollHeight });
    return () => clearInterval(tick);
  }, [router, toEnd]);
  return null;
}

/** What the message box is doing besides writing a new message. */
type Mode = { kind: "reply"; id: string; who: string; text: string } | { kind: "edit"; id: string; text: string } | null;
const Chat = createContext<{ mode: Mode; setMode: (m: Mode) => void }>({ mode: null, setMode: () => {} });

/** Joins the messages' menus to the message box. Give it a new key for each conversation. */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>(null);
  return <Chat.Provider value={{ mode, setMode }}>{children}</Chat.Provider>;
}

export function ChatBox({ groupId, max, to, toName }: { groupId: string; max: number; to: string | null; toName: string }) {
  const t = useT();
  const { mode, setMode } = useContext(Chat);
  const [text, setText] = useState("");
  const [state, action, pending] = useActionState(async (prev: FormState, data: FormData) => {
    const editing = data.has("messageId");
    const result = await (editing ? editMessageAction : postMessageAction)(prev, data);
    if (result?.ok) {
      setText("");
      setMode(null);
    }
    return result;
  }, null);
  const form = useRef<HTMLFormElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state?.ok) window.scrollTo({ top: document.body.scrollHeight });
  }, [state]);
  // Choosing Edit puts the old words in the box; choosing Reply or Edit puts the cursor there.
  useEffect(() => {
    if (mode?.kind === "edit") setText(mode.text);
    if (mode) box.current?.focus();
  }, [mode]);
  const cancel = () => {
    if (mode?.kind === "edit") setText("");
    setMode(null);
  };
  return (
    <form ref={form} action={action} className="sticky bottom-16 grid gap-2 border-t border-line bg-white py-2 lg:bottom-0">
      <input type="hidden" name="groupId" value={groupId} />
      {to && <input type="hidden" name="to" value={to} />}
      {mode?.kind === "edit" && <input type="hidden" name="messageId" value={mode.id} />}
      {mode?.kind === "reply" && <input type="hidden" name="replyTo" value={mode.id} />}
      {mode && (
        <div className="flex items-center gap-2 rounded-xl border-l-4 border-brand bg-soft py-1 pr-1 pl-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-brand">{mode.kind === "edit" ? t("chat.editing") : t("chat.replyingTo", { name: mode.who })}</p>
            <p className="truncate text-sm text-mute">{mode.text}</p>
          </div>
          <button type="button" onClick={cancel} aria-label={t("common.cancel")} className="grid size-10 shrink-0 place-items-center rounded-full text-lg text-mute">
            ✕
          </button>
        </div>
      )}
      <label className="sr-only" htmlFor="chat-text">
        {t("chat.label")}
      </label>
      <div className="flex items-end gap-2">
        <textarea
          ref={box}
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
          aria-label={mode?.kind === "edit" ? t("chat.save") : t("chat.send")}
          className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white disabled:opacity-40"
        >
          <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-current">
            <path d={mode?.kind === "edit" ? "M9 16.2l-3.5-3.5L4 14.2 9 19 20 8l-1.5-1.4z" : "M3 20l18-8L3 4v6l11 2-11 2z"} />
          </svg>
        </button>
      </div>
      {state && !state.ok && <Alert>{state.message}</Alert>}
    </form>
  );
}

const choice = "flex min-h-12 w-full items-center justify-center rounded-2xl bg-soft px-4 font-bold text-deep";

/** The "⋯" on a message: reply, copy, edit, delete. Deleting asks again here, not in a browser pop-up. */
export function MessageMenu({
  groupId,
  messageId,
  who,
  text,
  mine,
  canEdit,
  canDelete,
  isPrivate,
}: {
  groupId: string;
  messageId: string;
  who: string;
  text: string;
  mine: boolean;
  canEdit: boolean;
  canDelete: boolean;
  isPrivate: boolean;
}) {
  const t = useT();
  const { setMode } = useContext(Chat);
  const [step, setStep] = useState<"closed" | "menu" | "delete">("closed");
  const [state, action, pending] = useActionState(deleteMessageAction, null);
  const close = () => setStep("closed");
  const remove = () => {
    const data = new FormData();
    data.set("groupId", groupId);
    data.set("messageId", messageId);
    startTransition(() => action(data));
  };
  const question = isPrivate ? t("chat.confirmDeletePrivate") : mine ? t("chat.confirmDelete") : t("chat.confirmRemove");
  return (
    <>
      <button type="button" onClick={() => setStep("menu")} aria-label={t("chat.options")} className="min-h-7 min-w-8 text-base leading-none font-bold opacity-80">
        ⋯
      </button>
      {step !== "closed" && (
        <Sheet title={step === "menu" ? t("chat.options") : question} onClose={close}>
          {step === "menu" ? (
            <>
              <button type="button" className={choice} onClick={() => { setMode({ kind: "reply", id: messageId, who, text }); close(); }}>
                {t("chat.reply")}
              </button>
              <button type="button" className={choice} onClick={() => { void navigator.clipboard?.writeText(text).catch(() => {}); close(); }}>
                {t("chat.copy")}
              </button>
              {canEdit && (
                <button type="button" className={choice} onClick={() => { setMode({ kind: "edit", id: messageId, text }); close(); }}>
                  {t("chat.edit")}
                </button>
              )}
              {canDelete && (
                <button type="button" className={`${choice} !bg-bad-soft !text-bad`} onClick={() => setStep("delete")}>
                  {mine ? t("chat.delete") : t("chat.remove")}
                </button>
              )}
            </>
          ) : (
            <>
              {state && !state.ok && <Alert>{state.message}</Alert>}
              <button type="button" disabled={pending} className={`${choice} !bg-bad !text-white`} onClick={remove}>
                {pending ? t("common.saving") : mine ? t("chat.delete") : t("chat.remove")}
              </button>
            </>
          )}
          <button type="button" className={`${choice} !bg-white border border-line`} onClick={close}>
            {t("common.cancel")}
          </button>
        </Sheet>
      )}
    </>
  );
}
