"use server";
import { z } from "zod";
import { requireViewer } from "@/lib/dal";
import { getLang } from "@/i18n/server";
import { removePhone, savePhone } from "@/lib/push";

const sub = z.object({
  endpoint: z.string().url().startsWith("https://").max(2000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(10).max(100) }),
});

/** Saves this phone for notifications, for the signed-in person, in the language they use now. */
export async function savePushAction(input: unknown): Promise<{ ok: boolean }> {
  const viewer = await requireViewer();
  const parsed = sub.safeParse(input);
  if (!parsed.success) return { ok: false };
  await savePhone(viewer.id, { endpoint: parsed.data.endpoint, ...parsed.data.keys, lang: await getLang() });
  return { ok: true };
}

export async function removePushAction(endpoint: unknown): Promise<{ ok: boolean }> {
  const viewer = await requireViewer();
  const parsed = z.string().max(2000).safeParse(endpoint);
  if (!parsed.success) return { ok: false };
  await removePhone(viewer.id, parsed.data);
  return { ok: true };
}
