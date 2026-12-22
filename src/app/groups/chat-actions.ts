"use server";
import { getT } from "@/i18n/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deleteMessage, postMessage } from "@/lib/chat";
import { requireViewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import type { FormState } from "./actions";

const id = z.string().uuid();

export async function postMessageAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const text = z.string().max(5000).parse(form.get("text") ?? "");
  // Never guess: a bad id is refused, so a private message cannot fall through to the whole group.
  const to = form.get("to") === null ? null : id.parse(form.get("to"));
  try {
    await postMessage(viewer, groupId, text, to);
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: (await getT()).msg(error.message) };
    throw error;
  }
  revalidatePath(`/groups/${groupId}/chat`);
  return { ok: true, message: "" };
}

export async function deleteMessageAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const messageId = id.parse(form.get("messageId"));
  try {
    await deleteMessage(viewer, groupId, messageId);
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: (await getT()).msg(error.message) };
    throw error;
  }
  revalidatePath(`/groups/${groupId}/chat`);
  return { ok: true, message: "" };
}
