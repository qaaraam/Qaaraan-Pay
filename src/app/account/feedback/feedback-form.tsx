"use client";
import { useActionState, useState } from "react";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { FeedbackKind } from "@/lib/feedback";
import { feedbackAction, type FeedbackState } from "./actions";

type Props = { email: string; from: string; kinds: readonly FeedbackKind[]; max: number };

/** "Send another" starts a new form by giving it a new key. */
export function FeedbackForm(props: Props) {
  const [round, setRound] = useState(0);
  return <OneMessage key={round} {...props} again={() => setRound(round + 1)} />;
}

function OneMessage({ email, from, kinds, max, again }: Props & { again: () => void }) {
  const t = useT();
  const [state, action, pending] = useActionState<FeedbackState, FormData>(feedbackAction, null);
  // Kept here so a refused message is not lost: React empties a form after its action.
  const [kind, setKind] = useState<string>("");
  const [text, setText] = useState("");

  if (state?.ok) {
    return (
      <div className="grid gap-4">
        <Alert tone="good">{state.message}</Alert>
        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="plain" onClick={again}>
            {t("fb.another")}
          </Button>
          <ButtonLink href="/start" variant="plain">
            {t("nav.home")}
          </ButtonLink>
        </div>
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-5 rounded-3xl border border-line bg-white p-6 shadow-sm">
      <input type="hidden" name="from" value={from} />
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">{t("fb.kind")}</legend>
        {kinds.map((k) => (
          <label key={k} className="flex min-h-12 items-center gap-3 rounded-2xl border border-line px-4 has-checked:border-brand has-checked:bg-soft">
            <input type="radio" name="kind" value={k} required checked={kind === k} onChange={() => setKind(k)} className="size-5 accent-brand" />
            {t(`fb.${k}`)}
          </label>
        ))}
      </fieldset>
      <label className="block font-semibold">
        {t("fb.message")}
        <textarea
          name="text"
          required
          minLength={5}
          maxLength={max}
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-1.5 block w-full rounded-3xl border border-mute/40 bg-soft px-4 py-3 text-base font-normal focus:bg-white"
        />
        <span className="mt-1 block text-sm font-normal text-mute">{t("fb.hint")}</span>
      </label>
      {state && <Alert>{state.message}</Alert>}
      <Button type="submit" disabled={pending}>
        {pending ? t("pf.sending") : t("fb.send")}
      </Button>
      <p className="text-sm break-words text-mute">{t("fb.reply", { email })}</p>
    </form>
  );
}
