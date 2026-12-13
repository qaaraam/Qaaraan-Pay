"use client";
import { useActionState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { closeAccountAction, type CloseState } from "./actions";

export function CloseForm({ word }: { word: string }) {
  const [state, action, pending] = useActionState<CloseState, FormData>(closeAccountAction, {});
  return (
    <form action={action} className="grid gap-4">
      <Field label="Your password" name="password" type="password" autoComplete="current-password" required />
      <Field label={`Type ${word} to confirm`} name="typed" autoComplete="off" autoCapitalize="characters" required />
      {state.error && <Alert>{state.error}</Alert>}
      <Button type="submit" variant="danger" disabled={pending} className="justify-self-start">
        {pending ? "Closing…" : "Close my account for good"}
      </Button>
    </form>
  );
}
