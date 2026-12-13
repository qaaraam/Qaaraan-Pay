"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireViewer } from "@/lib/dal";
import { GroupError } from "@/lib/groups";
import { MAX_PROOF_BYTES, correctEntry, decideProof, submitProof, uploadStatement } from "@/lib/money";
import type { FormState } from "./actions";

// Every action checks the signed-in person and their role on the server again.

const id = z.string().uuid();
const MAX_CSV_BYTES = 2 * 1024 * 1024;

async function run(groupId: string, work: () => Promise<string | void>): Promise<FormState> {
  try {
    const message = await work();
    revalidatePath(`/groups/${groupId}`);
    return { ok: true, message: message || "Done." };
  } catch (error) {
    if (error instanceof GroupError) return { ok: false, message: error.message };
    throw error;
  }
}

export async function submitProofAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Add a photo or PDF of the payment." };
  if (file.size > MAX_PROOF_BYTES) return { ok: false, message: "The file is too big. The most is 4 MB." };
  return run(groupId, async () => {
    await submitProof(viewer, groupId, {
      amount: String(form.get("amount") ?? ""),
      paidOn: String(form.get("paidOn") ?? ""),
      note: String(form.get("note") ?? ""),
      file: { bytes: Buffer.from(await file.arrayBuffer()), name: file.name },
    });
    return "Sent. The odayga will check it, and it shows in the statement once accepted.";
  });
}

export async function decideProofAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const proofId = id.parse(form.get("proofId"));
  const decision = z.enum(["accept", "reject"]).parse(form.get("decision"));
  const reason = z.string().max(1000).parse(form.get("reason") ?? "");
  return run(groupId, async () => {
    await decideProof(viewer, groupId, proofId, decision, reason);
    return decision === "accept" ? "Accepted. It is now in the statement." : "Rejected. The member can see your reason.";
  });
}

export async function uploadStatementAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const groupId = id.parse(form.get("groupId"));
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose the CSV file from your bank." };
  if (file.size > MAX_CSV_BYTES) return { ok: false, message: "The file is too big. The most is 2 MB." };
  return run(groupId, async () => {
    const r = await uploadStatement(viewer, groupId, { name: file.name, text: await file.text() });
    const parts = [
      `${r.lines} lines read.`,
      `${r.added} added.`,
      r.matched ? `${r.matched} matched to accepted proofs.` : "",
      r.skipped ? `${r.skipped} were already in the app.` : "",
      r.hasBalance ? "" : "The file has no balance column, so the app cannot compare with the bank.",
      r.problems.length ? `${r.problems.length} lines could not be read: ${r.problems.slice(0, 3).join(" ")}` : "",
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
  return run(groupId, async () => {
    await correctEntry(viewer, groupId, entryId, { membershipId, description });
    return "Saved. Everyone can see this correction.";
  });
}
