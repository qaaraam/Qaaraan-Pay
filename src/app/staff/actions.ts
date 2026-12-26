"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/dal";
import { ASSIGNABLE_ROLES } from "@/lib/roles";
import { StaffError, setLocked, setRole } from "@/lib/staff";
import { sendTestEmail } from "@/lib/email-test";
import { sendNotice } from "@/lib/staff-notice";

// Every action checks the signed-in person again on the server. The page is never trusted.

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

const lockInput = z.object({
  userId: z.string().min(1).max(100),
  lock: z.enum(["1", "0"]),
  reason: z.string().max(200).default(""),
});

export async function lockAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("accounts.lock");
  const input = lockInput.safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, message: "Something is missing. Try again." };
  try {
    await setLocked(viewer, input.data.userId, input.data.lock === "1", input.data.reason);
  } catch (error) {
    if (error instanceof StaffError) return { ok: false, message: error.message };
    throw error;
  }
  revalidatePath("/staff");
  return { ok: true, message: input.data.lock === "1" ? "Account locked and signed out." : "Account unlocked." };
}

const roleInput = z.object({ userId: z.string().min(1).max(100), role: z.enum(ASSIGNABLE_ROLES) });

export async function roleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("staff.manage");
  const input = roleInput.safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, message: "Choose a role." };
  try {
    await setRole(viewer, input.data.userId, input.data.role);
  } catch (error) {
    if (error instanceof StaffError) return { ok: false, message: error.message };
    throw error;
  }
  revalidatePath("/staff");
  return { ok: true, message: "Role saved. They will need to sign in again." };
}

export async function testEmailAction(): Promise<ActionResult> {
  const viewer = await requireStaff("staff.area");
  const result = await sendTestEmail(viewer);
  return result.ok ? { ok: true, message: result.message } : { ok: false, message: result.message };
}

export async function noticeAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("notice.send");
  const text = z.string().max(1000).parse(form.get("text") ?? "");
  const result = await sendNotice(viewer, text);
  return result.ok ? { ok: true, message: result.message } : { ok: false, message: result.message };
}
