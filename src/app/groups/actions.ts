"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireViewer } from "@/lib/dal";
import {
  GroupError,
  cancelInvite,
  createGroup,
  createInvite,
  handOver,
  joinGroup,
  keepHead,
  leaveGroup,
  removeMember,
  updateGroup,
} from "@/lib/groups";
import { emailInvite } from "@/lib/notices";

// Every action checks the signed-in person on the server again. The page is never trusted.

import type { Key } from "@/i18n/en";
import { getT } from "@/i18n/server";

export type FormState = { ok: boolean; message: string } | null;

const id = z.string().uuid();
const details = z.object({
  name: z.string().max(200).default(""),
  purpose: z.string().max(1000).default(""),
  goal: z.string().max(40).default(""),
});

async function run(work: () => Promise<string | void>, done: Key | ""): Promise<FormState> {
  const t = await getT();
  try {
    await work();
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: t.msg(error.message) };
    throw error;
  }
  return { ok: true, message: done ? t(done) : "" };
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
  const result = await run(() => updateGroup(viewer, groupId, input), "msg.saved");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function newInviteAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const person = z.object({ name: z.string().max(200), email: z.string().max(300) }).parse(Object.fromEntries(form));
  let emailed = false;
  const result = await run(async () => {
    const token = await createInvite(viewer, groupId, person);
    emailed = await emailInvite(person.email.trim().toLowerCase(), token);
  }, "");
  revalidatePath(`/groups/${groupId}`);
  if (!result?.ok) return result;
  return { ok: true, message: (await getT())(emailed ? "msg.inviteSent" : "msg.inviteMade") };
}

export async function cancelInviteAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const inviteId = id.parse(form.get("inviteId"));
  const result = await run(() => cancelInvite(viewer, groupId, inviteId), "msg.linkOff");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function removeMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const membershipId = id.parse(form.get("membershipId"));
  const reason = z.string().max(1000).parse(form.get("reason") ?? "");
  const result = await run(() => removeMember(viewer, groupId, membershipId, reason), "msg.removed");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function handOverAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const membershipId = id.parse(form.get("membershipId"));
  const result = await run(() => handOver(viewer, groupId, membershipId), "msg.handed");
  revalidatePath(`/groups/${groupId}`);
  return result;
}

export async function keepHeadAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const result = await run(() => keepHead(viewer, groupId), "common.done");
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
