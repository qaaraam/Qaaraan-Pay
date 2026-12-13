"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireViewer } from "@/lib/dal";
import {
  GroupError,
  createGroup,
  createInvite,
  handOver,
  joinGroup,
  leaveGroup,
  removeMember,
  revokeInvites,
  updateGroup,
} from "@/lib/groups";

// Every action checks the signed-in person on the server again. The page is never trusted.

export type FormState = { ok: boolean; message: string } | null;

const id = z.string().uuid();
const details = z.object({
  name: z.string().max(200).default(""),
  purpose: z.string().max(1000).default(""),
  goal: z.string().max(40).default(""),
});

async function run(work: () => Promise<string | void>, done: string): Promise<FormState> {
  try {
    await work();
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: error.message };
    throw error;
  }
  return { ok: true, message: done };
}

export async function createGroupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const input = details.parse(Object.fromEntries(form));
  let groupId = "";
  const result = await run(async () => {
    groupId = await createGroup(viewer, input);
  }, "");
  if (!result?.ok) return result;
  redirect(`/groups/${groupId}`);
}

export async function updateGroupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const input = details.parse(Object.fromEntries(form));
  const result = await run(() => updateGroup(viewer, groupId, input), "Saved.");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function newInviteAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const result = await run(() => createInvite(viewer, groupId), "New link made. Any older link no longer works.");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function revokeInviteAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const result = await run(() => revokeInvites(viewer, groupId), "The link is switched off.");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function removeMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const membershipId = id.parse(form.get("membershipId"));
  const reason = z.string().max(1000).parse(form.get("reason") ?? "");
  const result = await run(() => removeMember(viewer, groupId, membershipId, reason), "Removed from the group.");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function handOverAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const membershipId = id.parse(form.get("membershipId"));
  const result = await run(() => handOver(viewer, groupId, membershipId), "Done. They are the odayga now.");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function leaveGroupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const result = await run(() => leaveGroup(viewer, groupId), "");
  if (!result?.ok) return result;
  redirect("/account");
}

export async function joinGroupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const token = z.string().max(100).parse(form.get("token"));
  let groupId = "";
  const result = await run(async () => {
    groupId = await joinGroup(viewer, token, form.get("consent") === "yes");
  }, "");
  if (!result?.ok) return result;
  redirect(`/groups/${groupId}`);
}
