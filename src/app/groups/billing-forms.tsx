"use client";
import { useActionState } from "react";
import { Alert, Button } from "@/components/ui";
import { managePaymentAction, payFeeAction, payMonthlyAction } from "./billing-actions";

const ACTIONS = { fee: payFeeAction, monthly: payMonthlyAction, manage: managePaymentAction } as const;

export function PayButton({ groupId, kind, label, variant = "main" }: { groupId: string; kind: keyof typeof ACTIONS; label: string; variant?: "main" | "plain" }) {
  const [state, action, pending] = useActionState(ACTIONS[kind], null);
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="groupId" value={groupId} />
      <Button type="submit" variant={variant} disabled={pending}>
        {pending ? "Opening Stripe…" : label}
      </Button>
      {state?.message && <Alert tone={state.ok ? "good" : "bad"}>{state.message}</Alert>}
    </form>
  );
}
