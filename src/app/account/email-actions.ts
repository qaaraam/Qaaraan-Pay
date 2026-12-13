"use server";
import { revalidatePath } from "next/cache";
import { requireViewer } from "@/lib/dal";
import { db } from "@/lib/db";

export async function setChatEmailsAction(form: FormData) {
  const viewer = await requireViewer();
  await db.user.update({ where: { id: viewer.id }, data: { chatEmails: form.get("on") === "1" } });
  revalidatePath("/account");
}
