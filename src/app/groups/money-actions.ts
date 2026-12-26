"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/dal";
import { askToPay, closeAsk } from "@/lib/asks";
import { GroupError } from "@/lib/groups";
import { removeStatement } from "@/lib/statements";
import { MAX_PROOF_BYTES, cancelMoneyOut, correctEntry, decideProof, recordMoneyOut, submitProof, undoProof, uploadStatement } from "@/lib/money";
import type { FormState } from "./actions";
import { formatDay } from "@/i18n/format";
import { getT } from "@/i18n/server";

// Every action checks the signed-in person and their role on the server again.

const id = z.string().uuid();
const MAX_CSV_BYTES = 2 * 1024 * 1024;

async function run(groupId: string, work: () => Promise<string | void>): Promise<FormState> {
  const t = await getT();
  try {
    const message = await work();
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: message || t("common.done") };
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: t.msg(error.message) };
    throw error;
  }
}

export async function submitProofAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const file = form.get("file");
  const t = await getT();
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: t("pf.errFile") };
  if (file.size > MAX_PROOF_BYTES) return { ok: false, message: t.msg("The file is too big. The most is 4 MB.") };
  return run(groupId, async () => {
    await submitProof(viewer, groupId, {
      amount: String(form.get("amount") ?? ""),
      paidOn: String(form.get("paidOn") ?? ""),
      note: String(form.get("note") ?? ""),
      file: { bytes: Buffer.from(await file.arrayBuffer()), name: file.name },
    });
    return t("msg.proofSent");
  });
}

export async function decideProofAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const proofId = id.parse(form.get("proofId"));
  const decision = z.enum(["accept", "reject"]).parse(form.get("decision"));
  const reason = z.string().max(1000).parse(form.get("reason") ?? "");
  const t = await getT();
  return run(groupId, async () => {
    await decideProof(viewer, groupId, proofId, decision, reason);
    return decision === "accept" ? t("msg.accepted") : t("msg.rejected");
  });
}

export async function uploadStatementAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const file = form.get("file");
  const t = await getT();
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: t("msg.chooseCsv") };
  if (file.size > MAX_CSV_BYTES) return { ok: false, message: t("msg.csvBig") };
  return run(groupId, async () => {
    const day = (d: string) => formatDay(new Date(`${d}T00:00:00Z`), t.lang, { tz: "UTC" });
    const r = await uploadStatement(viewer, groupId, { name: file.name, text: await file.text() });
    const parts = [
      t("msg.stPeriod", { from: day(r.firstDate), to: day(r.lastDate) }),
      t("msg.stLines", { n: r.lines }),
      t("msg.stAdded", { n: r.added }),
      r.matched ? t("msg.stMatched", { n: r.matched }) : "",
      r.skipped ? t("msg.stSkipped", { n: r.skipped }) : "",
      r.hasBalance ? "" : t("msg.stNoBalance"),
      r.problems.length ? `${t("msg.stProblems", { n: r.problems.length })} ${r.problems.slice(0, 3).join(" ")}` : "",
    ];
    return parts.filter(Boolean).join(" ");
  });
}

export async function correctEntryAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const entryId = id.parse(form.get("entryId"));
  const who = String(form.get("membershipId") ?? "");
  const membershipId = who ? id.parse(who) : null;
  const description = z.string().max(1000).parse(form.get("description") ?? "");
  const t = await getT();
  return run(groupId, async () => {
    await correctEntry(viewer, groupId, entryId, { membershipId, description });
    return t("msg.corrected");
  });
}

export async function moneyOutAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const t = await getT();
  let onBank = false;
  const result = await run(groupId, async () => {
    const outcome = await recordMoneyOut(viewer, groupId, {
      amount: String(form.get("amount") ?? ""),
      paidOn: String(form.get("paidOn") ?? ""),
      what: String(form.get("what") ?? "").slice(0, 1000),
    });
    onBank = outcome === "on-bank";
    return t("msg.outSaved");
  });
  return onBank ? { ok: false, message: t("msg.outOnBank") } : result;
}

export async function cancelMoneyOutAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const entryId = id.parse(form.get("entryId"));
  const t = await getT();
  return run(groupId, async () => {
    await cancelMoneyOut(viewer, groupId, entryId);
    return t("common.done");
  });
}

export async function undoProofAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const entryId = id.parse(form.get("entryId"));
  const t = await getT();
  return run(groupId, async () => {
    await undoProof(viewer, groupId, entryId);
    return t("common.done");
  });
}

export async function removeStatementAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const statementId = id.parse(form.get("statementId"));
  const t = await getT();
  return run(groupId, async () => {
    await removeStatement(viewer, groupId, statementId);
    return t("common.done");
  });
}

export async function askToPayAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const t = await getT();
  return run(groupId, async () => {
    await askToPay(viewer, groupId, {
      amount: String(form.get("amount") ?? ""),
      what: String(form.get("what") ?? "").slice(0, 1000),
      dueOn: String(form.get("dueOn") ?? ""),
      to: form.get("who") === "some" ? form.getAll("to").map(String) : "everyone",
    });
    return t(form.get("who") === "some" ? "ask.sentSome" : "ask.sent");
  });
}

export async function closeAskAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const askId = id.parse(form.get("askId"));
  return run(groupId, () => closeAsk(viewer, groupId, askId));
}
