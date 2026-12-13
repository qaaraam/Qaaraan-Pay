"use server";
import { getT } from "@/i18n/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { billingPortal, startFeeCheckout, startMemberCheckout } from "@/lib/billing";
import { requireViewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import { siteUrl } from "@/lib/site-url";
import type { FormState } from "./actions";

const id = z.string().uuid();

async function go(work: () => Promise<string>): Promise<FormState> {
  let url: string;
  try {
    url = await work();
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: (await getT()).msg(error.message) };
    throw error;
  }
  redirect(url);
}

export async function payFeeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  return go(async () => startFeeCheckout(viewer, groupId, await siteUrl()));
}

export async function payMonthlyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  return go(async () => startMemberCheckout(viewer, groupId, await siteUrl()));
}

export async function managePaymentAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  return go(async () => billingPortal(viewer, groupId, await siteUrl()));
}
