"use server";
import { requireViewer } from "@/lib/dal";
import { GroupError } from "@/lib/errors";
import { sendFeedback } from "@/lib/feedback";
import { getT } from "@/i18n/server";

export type FeedbackState = { ok: boolean; message: string } | null;

export async function feedbackAction(_prev: FeedbackState, form: FormData): Promise<FeedbackState> {
  const viewer = await requireViewer();
  const t = await getT();
  const read = (name: string) => String(form.get(name) ?? "").slice(0, 5000);
  try {
    await sendFeedback(viewer, { kind: read("kind"), text: read("text"), from: read("from") });
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: t.msg(error.message) };
    throw error;
  }
  return { ok: true, message: t("fb.sent") };
}
