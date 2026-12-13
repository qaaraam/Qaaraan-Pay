"use client";
import { useActionState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { useT } from "@/i18n/client";
import { closeAccountAction, type CloseState } from "./actions";

export function CloseForm({ word }: { word: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<CloseState, FormData>(closeAccountAction, {});
  return (
    <form action={action} className="grid gap-4">
      <Field label={t("common.yourPassword")} name="password" type="password" autoComplete="current-password" required />
      <Field label={t("close.type", { word })} name="typed" autoComplete="off" autoCapitalize="characters" required />
      {state.error && <Alert>{state.error}</Alert>}
      <Button type="submit" variant="danger" disabled={pending} className="justify-self-start">
        {pending ? t("close.busy") : t("close.button")}
      </Button>
    </form>
  );
}
