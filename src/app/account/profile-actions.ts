"use server";
import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import { removeAvatar, setAvatar } from "@/lib/profile";
import { getT } from "@/i18n/server";

export type ProfileFormState = { ok: boolean; message: string } | null;

export async function setAvatarAction(_prev: ProfileFormState, form: FormData): Promise<ProfileFormState> {
  const viewer = await requireViewer();
  const t = await getT();
  try {
    await setAvatar(viewer, String(form.get("image") ?? ""));
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: t.msg(error.message) };
    throw error;
  }
  revalidatePath("/account");
  return { ok: true, message: t("profile.saved") };
}

export async function removeAvatarAction(_prev: ProfileFormState, _form: FormData): Promise<ProfileFormState> {
  const viewer = await requireViewer();
  const t = await getT();
  await removeAvatar(viewer);
  revalidatePath("/account");
  return { ok: true, message: t("profile.removed") };
}
