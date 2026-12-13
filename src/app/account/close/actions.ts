"use server";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/dal";
import { closeAccount } from "@/lib/data-rights";
import { GroupError } from "@/lib/errors";

export type CloseState = { error?: string };

export async function closeAccountAction(_: CloseState, form: FormData): Promise<CloseState> {
  const viewer = await requireViewer();
  try {
    await closeAccount(viewer, { password: String(form.get("password") ?? ""), typed: String(form.get("typed") ?? "") });
  } catch (error) {
    if (error instanceof GroupError) return { error: error.message };
    throw error;
  }
  redirect("/closed");
}
