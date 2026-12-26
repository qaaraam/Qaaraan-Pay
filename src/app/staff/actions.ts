"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/dal";
import { ASSIGNABLE_ROLES } from "@/lib/roles";
import { StaffError, deleteAccount, deleteCustomRole, giveRoleByEmail, saveCustomRole, setLocked, setRole } from "@/lib/staff";
import { finishHeadChange, moveGroup, moveMember, startHeadChange, stopHeadChange } from "@/lib/staff-groups";
import { setFeedbackDone } from "@/lib/feedback";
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
  revalidatePath("/staff", "layout");
  return { ok: true, message: input.data.lock === "1" ? "Account locked and signed out." : "Account unlocked." };
}

/** Runs one staff change and turns its refusals into a message on the page. */
async function run(work: () => Promise<unknown>, done: string): Promise<ActionResult> {
  try {
    await work();
  } catch (error) {
    if (error instanceof StaffError) return { ok: false, message: error.message };
    throw error;
  }
  revalidatePath("/staff", "layout");
  return { ok: true, message: done };
}
const wrong: ActionResult = { ok: false, message: "Something is missing. Try again." };

export async function deleteAccountAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("accounts.delete");
  const input = z.object({ userId: z.string().min(1).max(100), typed: z.string().max(20), reason: z.string().max(200) }).safeParse(Object.fromEntries(form));
  return input.success ? run(() => deleteAccount(viewer, input.data.userId, input.data), "Account deleted.") : wrong;
}

/** "ADMIN", "SUPPORT", "USER", or "custom:<id>" for a role the super admin made. */
const roleChoice = z.union([z.enum(ASSIGNABLE_ROLES), z.string().regex(/^custom:[0-9a-f-]{36}$/)]);
const readRole = (value: z.infer<typeof roleChoice>) =>
  value === "ADMIN" || value === "SUPPORT" || value === "USER" ? ([value, null] as const) : (["CUSTOM", value.slice("custom:".length)] as const);

export async function roleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("staff.manage");
  const input = z.object({ userId: z.string().min(1).max(100), role: roleChoice }).safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, message: "Choose a role." };
  const [role, customId] = readRole(input.data.role);
  return run(() => setRole(viewer, input.data.userId, role, customId), "Role saved. They will need to sign in again.");
}

export async function giveRoleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("staff.manage");
  const input = z.object({ email: z.string().min(3).max(200), role: roleChoice }).safeParse(Object.fromEntries(form));
  if (!input.success) return wrong;
  const [role, customId] = readRole(input.data.role);
  if (role === "USER") return wrong;
  return run(() => giveRoleByEmail(viewer, input.data.email, role, customId), "Done. Ask them to sign in again, and their dashboard opens. The first time, they switch on two-step login.");
}

export async function saveRoleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("staff.manage");
  const input = z
    .object({ roleId: z.uuid().nullable(), name: z.string().max(100), permissions: z.array(z.string().max(40)).max(20) })
    .safeParse({ roleId: form.get("roleId"), name: form.get("name"), permissions: form.getAll("permission") });
  if (!input.success) return wrong;
  return run(() => saveCustomRole(viewer, input.data.roleId, input.data), input.data.roleId ? "Saved." : "Role made. You can now give it to someone.");
}

export async function deleteRoleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("staff.manage");
  const id = z.uuid().safeParse(form.get("roleId"));
  return id.success ? run(() => deleteCustomRole(viewer, id.data), "Role deleted.") : wrong;
}

const moveInput = z.object({
  groupId: z.uuid(),
  membershipId: z.union([z.uuid(), z.literal("")]),
  move: z.enum(["suspend", "remove", "restore"]),
  reason: z.string().max(200).default(""),
});

export async function moveAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("groups.view");
  const input = moveInput.safeParse(Object.fromEntries(form));
  if (!input.success) return wrong;
  const { groupId, membershipId, move, reason } = input.data;
  const done = { suspend: "Suspended.", remove: "Removed.", restore: "Switched back on." }[move];
  return run(() => (membershipId ? moveMember(viewer, groupId, membershipId, move, reason) : moveGroup(viewer, groupId, move, reason)), done);
}

const headInput = z.object({ groupId: z.uuid(), membershipId: z.union([z.uuid(), z.literal("")]), step: z.enum(["start", "stop", "finish"]), reason: z.string().max(200).default("") });

/** A new group head, when the head cannot be reached: start the 7 days, stop it, or finish it. */
export async function headAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("groups.head");
  const input = headInput.safeParse(Object.fromEntries(form));
  if (!input.success) return wrong;
  const { groupId, membershipId, step, reason } = input.data;
  if (step === "start") return run(() => startHeadChange(viewer, groupId, membershipId, reason), "Started. The group head has 7 days to answer.");
  if (step === "stop") return run(() => stopHeadChange(viewer, groupId), "Stopped. The group head stays the same.");
  return run(() => finishHeadChange(viewer, groupId), "Done. The group has a new head.");
}

export async function noticeAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const viewer = await requireStaff("notice.send");
  const text = z.string().max(1000).parse(form.get("text") ?? "");
  const result = await sendNotice(viewer, text);
  return result.ok ? { ok: true, message: result.message } : { ok: false, message: result.message };
}

export async function feedbackDoneAction(form: FormData) {
  const viewer = await requireStaff("feedback.view");
  const input = z.object({ id: z.uuid(), done: z.enum(["1", "0"]) }).safeParse(Object.fromEntries(form));
  if (!input.success) return;
  await setFeedbackDone(viewer, input.data.id, input.data.done === "1");
  revalidatePath("/staff/feedback");
}
