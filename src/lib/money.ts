import "server-only";
import { createHash } from "node:crypto";
import { audit } from "@/lib/audit";
import { balancesOf, oldestFirst, readBankCsv } from "@/lib/bank-csv";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { GroupError, loadGroup, requireTwoStep, TWO_STEP_TO_MANAGE, type LoadedGroup } from "@/lib/groups";
import { noticeProofDecided, noticeProofSent } from "@/lib/notices";

/**
 * Money records: proof of payment, bank statements, the statement everyone sees, and corrections.
 * The app never holds or moves money. Sums are done here in whole pence, never by AI.
 * Dates and amounts can never be corrected; only who paid and the description can.
 */

export const MAX_PROOF_BYTES = 4 * 1024 * 1024;
export const MATCH_DAYS = 3;
const MAX_PENCE = 100_000_000;

// ---------- small helpers ----------

/** "12.50" → 1250. For payments: at least 1p, at most £1,000,000. */
export function parseAmount(text: string): number {
  const clean = text.replace(/[£,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) throw new GroupError("Write the amount in pounds, such as 50 or 12.50.");
  const [whole, frac = ""] = clean.split(".");
  const pence = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (pence < 1 || pence > MAX_PENCE) throw new GroupError("The amount must be between 1p and £1,000,000.");
  return pence;
}

function parseDay(text: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new GroupError("Choose the date you paid.");
  const date = new Date(`${text}T00:00:00Z`);
  const tomorrow = Date.now() + 86_400_000;
  if (Number.isNaN(date.getTime()) || date.getTime() > tomorrow || date.getUTCFullYear() < 2000) {
    throw new GroupError("The date must be today or earlier.");
  }
  return date;
}

/** The file's real type from its first bytes. The name and the browser's claim are not trusted. */
export function sniffFileType(bytes: Buffer): "image/jpeg" | "image/png" | "application/pdf" | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  return null;
}

const dayMs = 86_400_000;

/** Each member's payment reference, such as QP3F9A1C. Members put it on their bank transfer. */
export function memberReference(membershipId: string) {
  return "QP" + membershipId.replace(/-/g, "").slice(0, 6).toUpperCase();
}

/** The member whose reference is in a bank line's description, if exactly one matches. */
function payerFromReference(description: string, members: { membershipId: string }[]) {
  const text = description.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const found = members.filter((m) => text.includes(memberReference(m.membershipId)));
  return found.length === 1 ? found[0]!.membershipId : null;
}

export async function requireOdayga(viewer: Viewer, groupId: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded || loaded.me.role !== "ODAYGA") throw new GroupError("Only the odayga can do this.");
  await requireTwoStep(viewer.id, TWO_STEP_TO_MANAGE);
  return loaded;
}

/** Names of everyone who was ever in the group, so old payments keep their payer's name. */
async function namesOf(loaded: LoadedGroup) {
  const all = await db.membership.findMany({ where: { groupId: loaded.group.id } });
  return new Map(all.map((m) => [m.id, loaded.cipher.dec("display-name", m.displayNameEnc)]));
}

// ---------- proof of payment ----------

export async function submitProof(
  viewer: Viewer,
  groupId: string,
  input: { amount: string; paidOn: string; note: string; file: { bytes: Buffer; name: string } },
) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded) throw new GroupError("You are not in this group.");
  const amount = parseAmount(input.amount);
  const paidOn = parseDay(input.paidOn);
  const note = input.note.trim().replace(/\s+/g, " ").slice(0, 200);
  const { bytes } = input.file;
  if (!bytes.length) throw new GroupError("Add a photo or PDF of the payment.");
  if (bytes.length > MAX_PROOF_BYTES) throw new GroupError("The file is too big. The most is 4 MB.");
  const type = sniffFileType(bytes);
  if (!type) throw new GroupError("Use a photo (JPG or PNG) or a PDF.");

  const c = loaded.cipher;
  const proof = await db.proof.create({
    data: {
      groupId,
      membershipId: loaded.me.membershipId,
      paidOn,
      amountEnc: c.enc("amount", String(amount)),
      noteEnc: c.enc("note", note),
      fileEnc: new Uint8Array(c.encBytes("proof-file", bytes)),
      fileType: type,
      fileNameEnc: c.enc("file-name", input.file.name.slice(0, 120)),
    },
    select: { id: true },
  });
  await audit({ action: "proof.submitted", actorId: viewer.id, targetType: "group", targetId: groupId });
  await noticeProofSent(groupId);
  return proof.id;
}

/** The odayga sees every proof; a member sees their own. */
export async function listProofs(viewer: Viewer, loaded: LoadedGroup) {
  const isOdayga = loaded.me.role === "ODAYGA";
  const rows = await db.proof.findMany({
    where: { groupId: loaded.group.id, ...(isOdayga ? {} : { membershipId: loaded.me.membershipId }) },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
    select: { id: true, membershipId: true, createdAt: true, paidOn: true, amountEnc: true, noteEnc: true, status: true, rejectReasonEnc: true, decidedAt: true, fileType: true },
  });
  const names = await namesOf(loaded);
  const c = loaded.cipher;
  return rows.map((p) => ({
    id: p.id,
    mine: p.membershipId === loaded.me.membershipId,
    who: names.get(p.membershipId) ?? "Former member",
    sentAt: p.createdAt,
    paidOn: p.paidOn,
    amount: Number(c.dec("amount", p.amountEnc)),
    note: c.dec("note", p.noteEnc),
    status: p.status,
    rejectReason: p.rejectReasonEnc ? c.dec("reject-reason", p.rejectReasonEnc) : null,
    decidedAt: p.decidedAt,
    fileType: p.fileType,
  }));
}

/** The proof file, for its sender and the odayga only: receipts can show bank details. */
export async function openProofFile(viewer: Viewer, groupId: string, proofId: string) {
  const loaded = await loadGroup(viewer, groupId);
  if (!loaded || !/^[0-9a-f-]{36}$/.test(proofId)) return null;
  const proof = await db.proof.findFirst({ where: { id: proofId, groupId } });
  if (!proof) return null;
  if (loaded.me.role !== "ODAYGA" && proof.membershipId !== loaded.me.membershipId) return null;
  const bytes = loaded.cipher.decBytes("proof-file", Buffer.from(proof.fileEnc));
  // The sender closed their account: the photo is gone, the record stays.
  if (!bytes.length) return null;
  await audit({ action: "proof.file_opened", actorId: viewer.id, targetType: "group", targetId: groupId });
  return { bytes, type: proof.fileType };
}

export async function decideProof(viewer: Viewer, groupId: string, proofId: string, decision: "accept" | "reject", reason: string) {
  const loaded = await requireOdayga(viewer, groupId);
  const c = loaded.cipher;
  const proof = await db.proof.findFirst({ where: { id: proofId, groupId } });
  if (!proof) throw new GroupError("That proof was not found.");
  if (proof.status !== "PENDING") throw new GroupError("This proof was already checked.");

  if (decision === "reject") {
    const text = reason.trim().replace(/\s+/g, " ");
    if (text.length < 5) throw new GroupError("Write a reason of at least 5 characters. The member will see it.");
    await db.proof.update({
      where: { id: proofId },
      data: { status: "REJECTED", decidedAt: new Date(), decidedById: viewer.id, rejectReasonEnc: c.enc("reject-reason", text.slice(0, 300)) },
    });
    await audit({ action: "proof.rejected", actorId: viewer.id, targetType: "group", targetId: groupId });
    await noticeProofDecided(groupId, proof.membershipId, false);
    return;
  }

  const amount = Number(c.dec("amount", proof.amountEnc));
  const note = c.dec("note", proof.noteEnc);
  // If a bank statement already showed this payment without a name, attach the proof to that line.
  const bankLine = await findUnclaimedBankLine(loaded, amount, proof.paidOn, proof.membershipId);

  await db.$transaction(async (tx) => {
    const updated = await tx.proof.updateMany({
      where: { id: proofId, status: "PENDING" },
      data: { status: "ACCEPTED", decidedAt: new Date(), decidedById: viewer.id },
    });
    if (updated.count !== 1) throw new GroupError("This proof was already checked.");
    if (bankLine) {
      await tx.entry.update({ where: { id: bankLine }, data: { proofId, membershipId: proof.membershipId } });
    } else {
      await tx.entry.create({
        data: {
          groupId,
          bookedOn: proof.paidOn,
          direction: "IN",
          source: "PROOF",
          amountEnc: c.enc("amount", String(amount)),
          descriptionEnc: c.enc("description", note || "Payment"),
          membershipId: proof.membershipId,
          proofId,
        },
      });
    }
  });
  await audit({ action: "proof.accepted", actorId: viewer.id, targetType: "group", targetId: groupId, detail: { matchedBankLine: !!bankLine } });
  await noticeProofDecided(groupId, proof.membershipId, true);
}

/**
 * For a proof accepted by mistake. Its line stays in the statement at £0.00, marked cancelled, and the change is
 * shown to everyone. The proof goes back to "waiting", so the odayga can reject it with a reason or accept it again.
 * Once the bank has shown the payment the money is really there, so it can no longer be undone.
 */
export async function undoProof(viewer: Viewer, groupId: string, entryId: string) {
  const loaded = await requireOdayga(viewer, groupId);
  const c = loaded.cipher;
  const entry = await db.entry.findFirst({ where: { id: entryId, groupId, source: "PROOF", proofId: { not: null } } });
  if (!entry) throw new GroupError("That line was not found.");
  if (entry.bankLineHash) throw new GroupError("The bank has already shown this payment, so it cannot be undone.");
  const pounds = (Number(c.dec("amount", entry.amountEnc)) / 100).toFixed(2);
  const description = `Cancelled (was £${pounds}): ${c.dec("description", entry.descriptionEnc)}`;

  await db.$transaction(async (tx) => {
    // Checked again here: a statement added at the same moment may just have confirmed it.
    const updated = await tx.entry.updateMany({
      where: { id: entryId, proofId: entry.proofId, bankLineHash: null },
      data: { amountEnc: c.enc("amount", "0"), descriptionEnc: c.enc("description", description), proofId: null },
    });
    if (updated.count !== 1) throw new GroupError("That line was not found.");
    await tx.proof.update({ where: { id: entry.proofId! }, data: { status: "PENDING", decidedAt: null, decidedById: null } });
    await tx.entryChange.create({
      data: { entryId, changedById: viewer.id, field: "amount", oldEnc: c.enc("change-old", `£${pounds}`), newEnc: c.enc("change-new", "£0.00") },
    });
  });
  await audit({ action: "proof.undone", actorId: viewer.id, targetType: "group", targetId: groupId });
}

async function findUnclaimedBankLine(loaded: LoadedGroup, amount: number, on: Date, payer: string) {
  const candidates = await db.entry.findMany({
    where: {
      groupId: loaded.group.id,
      direction: "IN",
      source: "STATEMENT",
      proofId: null,
      // A line with no payer yet, or one the bank reference already linked to this member.
      OR: [{ membershipId: null }, { membershipId: payer }],
      bookedOn: { gte: new Date(on.getTime() - MATCH_DAYS * dayMs), lte: new Date(on.getTime() + MATCH_DAYS * dayMs) },
    },
    orderBy: { bookedOn: "asc" },
  });
  const same = candidates.filter((e) => Number(loaded.cipher.dec("amount", e.amountEnc)) === amount);
  return (same.find((e) => e.membershipId === payer) ?? same[0])?.id ?? null;
}

// ---------- bank statements ----------

function lineHash(groupId: string, date: string, amount: number, description: string, nth: number) {
  return createHash("sha256").update([groupId, date, amount, description.toLowerCase(), nth].join("|")).digest("hex");
}

/** What a statement was read from. A PDF is read on the odayga's own device and arrives here as CSV lines. Photos are no longer accepted, but earlier ones are still known. */
function fileKind(name: string) {
  return /\.pdf$/i.test(name) ? "pdf" : /\.(jpe?g|png|heic|heif|webp)$/i.test(name) ? "photo" : "csv";
}

/**
 * The same bank line is worded differently in a CSV, a PDF and a photo, so its fingerprint differs too.
 * This finds lines already in the app from another kind of file: same date and amount, each used once.
 */
async function knownFromOtherKinds(loaded: LoadedGroup, fileName: string, hashes: string[], days: string[]) {
  const c = loaded.cipher;
  const kind = fileKind(fileName);
  const rows = await db.entry.findMany({
    where: {
      groupId: loaded.group.id,
      source: { not: "OPENING_BALANCE" },
      bankLineHash: { not: null, notIn: hashes },
      bookedOn: {
        gte: new Date(new Date(`${days[0]}T00:00:00Z`).getTime() - MATCH_DAYS * dayMs),
        lte: new Date(new Date(`${days[days.length - 1]}T00:00:00Z`).getTime() + MATCH_DAYS * dayMs),
      },
    },
    include: { statement: { select: { fileNameEnc: true } } },
  });
  return rows
    .filter((e) => e.statement && fileKind(c.dec("file-name", e.statement.fileNameEnc)) !== kind)
    .map((e) => ({
      id: e.id,
      on: e.bookedOn.getTime(),
      // A proof or money out keeps the date the person typed, so it may be a few days from the bank's.
      slack: e.source === "STATEMENT" ? 0 : MATCH_DAYS * dayMs,
      amount: (e.direction === "IN" ? 1 : -1) * Number(c.dec("amount", e.amountEnc)),
      used: false,
    }));
}

/**
 * Money that was in the account before the earliest statement. It is set by the first statement that shows a
 * balance, and moves back when an earlier statement is added later. Null means leave it as it is.
 */
async function newOpening(loaded: LoadedGroup, opening: number | null, firstDate: string | null, hashes: string[]) {
  if (opening === null || !firstDate) return null;
  const c = loaded.cipher;
  const from = new Date(`${firstDate}T00:00:00Z`);
  const current = await db.entry.findFirst({ where: { groupId: loaded.group.id, source: "OPENING_BALANCE" } });
  if (current && current.bookedOn <= from) return null;
  // Lines from before this statement (from files without a balance) are already counted on their own.
  const earlier = await db.entry.findMany({
    where: { groupId: loaded.group.id, source: { not: "OPENING_BALANCE" }, bankLineHash: { not: null, notIn: hashes }, bookedOn: { lt: from } },
  });
  const counted = earlier.reduce((sum, e) => sum + (e.direction === "IN" ? 1 : -1) * Number(c.dec("amount", e.amountEnc)), 0);
  const on = earlier.reduce((first, e) => (e.bookedOn < first ? e.bookedOn : first), from);
  return { on, amount: opening - counted };
}

export async function uploadStatement(viewer: Viewer, groupId: string, file: { name: string; text: string }) {
  const loaded = await requireOdayga(viewer, groupId);
  const c = loaded.cipher;
  const csv = readBankCsv(file.text);
  if (!csv.lines.length) throw new GroupError(csv.problems[0] ?? "No payments were found in this file.");
  const { closing, opening, firstDate, lastDate } = balancesOf(csv);

  // Lines already in the app (from an earlier upload) are skipped by their fingerprint.
  const seen = new Map<string, number>();
  const lines = oldestFirst(csv).map((l) => {
    const key = `${l.date}|${l.amount}|${l.description.toLowerCase()}`;
    const nth = (seen.get(key) ?? 0) + 1;
    seen.set(key, nth);
    return { ...l, hash: lineHash(groupId, l.date, l.amount, l.description, nth) };
  });
  const existing = new Map(
    (await db.entry.findMany({ where: { groupId, bankLineHash: { in: lines.map((l) => l.hash) } }, select: { id: true, bankLineHash: true } })).map(
      (e) => [e.bankLineHash!, e.id],
    ),
  );

  // Accepted proofs and recorded money out that the bank has not confirmed yet, to match lines against.
  const waiting = (
    await db.entry.findMany({ where: { groupId, source: { in: ["PROOF", "MANUAL"] }, bankLineHash: null }, orderBy: { bookedOn: "asc" } })
  ).map((e) => ({
    id: e.id,
    on: e.bookedOn.getTime(),
    // Money out counts as negative, the same as on the bank's line.
    amount: (e.direction === "IN" ? 1 : -1) * Number(c.dec("amount", e.amountEnc)),
    used: false,
  }));

  const days = lines.map((l) => l.date).sort();
  const known = await knownFromOtherKinds(loaded, file.name, lines.map((l) => l.hash), days);
  const start = await newOpening(loaded, opening, firstDate, lines.map((l) => l.hash));
  let added = 0;
  let matched = 0;
  let skipped = 0;

  const statementId = await db.$transaction(async (tx) => {
    const statement = await tx.statement.create({
      data: {
        groupId,
        uploadedById: viewer.id,
        fileNameEnc: c.enc("file-name", file.name.slice(0, 120)),
        lines: lines.length,
        added: 0,
        matched: 0,
        skipped: 0,
        closingBalanceEnc: c.enc("closing-balance", closing === null ? "" : String(closing)),
        lastDate: lastDate ? new Date(`${lastDate}T00:00:00Z`) : null,
        firstDate: firstDate ? new Date(`${firstDate}T00:00:00Z`) : null,
        openingBalanceEnc: c.enc("closing-balance", opening === null ? "" : String(opening)),
      },
    });

    if (start) {
      const data = {
        bookedOn: start.on,
        direction: start.amount >= 0 ? ("IN" as const) : ("OUT" as const),
        amountEnc: c.enc("amount", String(Math.abs(start.amount))),
        statementId: statement.id,
      };
      await tx.entry.upsert({
        where: { groupId_bankLineHash: { groupId, bankLineHash: `opening:${groupId}` } },
        update: data,
        create: {
          ...data,
          groupId,
          source: "OPENING_BALANCE",
          descriptionEnc: c.enc("description", "Money already in the account before the first statement"),
          bankLineHash: `opening:${groupId}`,
        },
      });
    }

    // Every payment on this statement, new or already in the app, so it can be opened on its own.
    const onThis: string[] = [];
    for (const line of lines) {
      const same = existing.get(line.hash);
      if (same) {
        onThis.push(same);
        skipped++;
        continue;
      }
      const on = new Date(`${line.date}T00:00:00Z`).getTime();
      const already = known.find((k) => !k.used && k.amount === line.amount && Math.abs(k.on - on) <= k.slack);
      if (already) {
        already.used = true;
        onThis.push(already.id);
        skipped++;
        continue;
      }
      const expected = waiting.find((w) => !w.used && w.amount === line.amount && Math.abs(w.on - on) <= MATCH_DAYS * dayMs);
      if (expected) {
        expected.used = true;
        onThis.push(expected.id);
        await tx.entry.update({ where: { id: expected.id }, data: { bankLineHash: line.hash, statementId: statement.id } });
        matched++;
        continue;
      }
      const made = await tx.entry.create({
        select: { id: true },
        data: {
          groupId,
          membershipId: line.amount > 0 ? payerFromReference(line.description, loaded.members) : null,
          bookedOn: new Date(on),
          direction: line.amount > 0 ? "IN" : "OUT",
          source: "STATEMENT",
          amountEnc: c.enc("amount", String(Math.abs(line.amount))),
          descriptionEnc: c.enc("description", line.description),
          statementId: statement.id,
          bankLineHash: line.hash,
        },
      });
      onThis.push(made.id);
      added++;
    }
    await tx.statementLine.createMany({ data: onThis.map((entryId) => ({ statementId: statement.id, entryId })), skipDuplicates: true });
    await tx.statement.update({ where: { id: statement.id }, data: { added, matched, skipped } });
    return statement.id;
  });

  await audit({ action: "statement.uploaded", actorId: viewer.id, targetType: "group", targetId: groupId, detail: { lines: lines.length, added, matched, skipped } });
  return { statementId, firstDate: firstDate!, lastDate: lastDate!, lines: lines.length, added, matched, skipped, problems: csv.problems, hasBalance: closing !== null };
}

// ---------- money out, written down by the odayga ----------

/** Kept as its own name so the two money-out actions below read clearly; two-step login is optional, not required. */
async function requireOdaygaWithTwoStep(viewer: Viewer, groupId: string) {
  return requireOdayga(viewer, groupId);
}

/**
 * Records money the odayga took out of the group account. The app moves no money. Everyone sees the line,
 * marked as not on a bank statement until a statement shows it. Returns "on-bank" and saves nothing when a
 * statement already shows the same amount going out, so it is not counted twice.
 */
export async function recordMoneyOut(viewer: Viewer, groupId: string, input: { amount: string; paidOn: string; what: string }) {
  const loaded = await requireOdaygaWithTwoStep(viewer, groupId);
  const c = loaded.cipher;
  const amount = parseAmount(input.amount);
  const on = parseDay(input.paidOn);
  const what = input.what.trim().replace(/\s+/g, " ");
  if (what.length < 2 || what.length > 140) throw new GroupError("The description must be 2 to 140 characters.");

  const nearby = await db.entry.findMany({
    where: {
      groupId,
      direction: "OUT",
      // Any line the bank has shown, including money out written down here first and confirmed later.
      bankLineHash: { not: null },
      source: { not: "OPENING_BALANCE" },
      bookedOn: { gte: new Date(on.getTime() - MATCH_DAYS * dayMs), lte: new Date(on.getTime() + MATCH_DAYS * dayMs) },
    },
  });
  if (nearby.some((e) => Number(c.dec("amount", e.amountEnc)) === amount)) return "on-bank" as const;

  await db.entry.create({
    data: {
      groupId,
      bookedOn: on,
      direction: "OUT",
      source: "MANUAL",
      amountEnc: c.enc("amount", String(amount)),
      descriptionEnc: c.enc("description", what),
    },
  });
  await audit({ action: "entry.money_out", actorId: viewer.id, targetType: "group", targetId: groupId });
  return "saved" as const;
}

/**
 * For money out entered by mistake. The line stays, at £0.00 and marked cancelled, and the change is shown
 * to everyone, so nothing disappears. A line the bank has confirmed cannot be cancelled.
 */
export async function cancelMoneyOut(viewer: Viewer, groupId: string, entryId: string) {
  const loaded = await requireOdaygaWithTwoStep(viewer, groupId);
  const c = loaded.cipher;
  const entry = await db.entry.findFirst({ where: { id: entryId, groupId, source: "MANUAL", bankLineHash: null } });
  const amount = entry ? Number(c.dec("amount", entry.amountEnc)) : 0;
  if (!entry || amount === 0) throw new GroupError("That line was not found.");
  const pounds = (amount / 100).toFixed(2);
  const description = `Cancelled (was £${pounds}): ${c.dec("description", entry.descriptionEnc)}`;

  await db.$transaction(async (tx) => {
    const updated = await tx.entry.updateMany({
      where: { id: entryId, bankLineHash: null },
      data: { amountEnc: c.enc("amount", "0"), descriptionEnc: c.enc("description", description) },
    });
    if (updated.count !== 1) throw new GroupError("That line was not found.");
    await tx.entryChange.create({
      data: { entryId, changedById: viewer.id, field: "amount", oldEnc: c.enc("change-old", `£${pounds}`), newEnc: c.enc("change-new", "£0.00") },
    });
  });
  await audit({ action: "entry.money_out_cancelled", actorId: viewer.id, targetType: "group", targetId: groupId });
}

// ---------- what everyone sees ----------

export async function groupMoney(loaded: LoadedGroup) {
  const c = loaded.cipher;
  const [entries, latest, pendingProofs, names] = await Promise.all([
    db.entry.findMany({
      where: { groupId: loaded.group.id },
      orderBy: [{ bookedOn: "asc" }, { createdAt: "asc" }],
      include: { _count: { select: { changes: true } } },
    }),
    db.statement.findFirst({ where: { groupId: loaded.group.id, removedAt: null }, orderBy: [{ lastDate: "desc" }, { uploadedAt: "desc" }] }),
    db.proof.count({ where: { groupId: loaded.group.id, status: "PENDING" } }),
    namesOf(loaded),
  ]);

  let balance = 0;
  let confirmed = 0;
  let totalIn = 0;
  let totalOut = 0;
  let notOnStatement = 0;
  let outNotOnStatement = 0;
  const row = (e: (typeof entries)[number], amount: number) => ({
    id: e.id,
    date: e.bookedOn,
    direction: e.direction,
    source: e.source,
    amount,
    description: c.dec("description", e.descriptionEnc),
    who: e.membershipId ? (names.get(e.membershipId) ?? "Former member") : null,
    membershipId: e.membershipId,
    onBankStatement: !!e.bankLineHash,
    corrections: e._count.changes,
    balanceAfter: balance,
  });
  const rows = entries.map((e) => {
    const amount = Number(c.dec("amount", e.amountEnc));
    const signed = e.direction === "IN" ? amount : -amount;
    balance += signed;
    if (e.bankLineHash) confirmed += signed;
    else if (e.source === "MANUAL") outNotOnStatement += amount;
    else notOnStatement += signed;
    // Money that was there before the first statement did not come in or go out.
    if (e.source === "OPENING_BALANCE") return row(e, amount);
    if (e.direction === "IN") totalIn += amount;
    else totalOut += amount;
    return row(e, amount);
  });

  const bankText = latest ? c.dec("closing-balance", latest.closingBalanceEnc) : "";
  const bankBalance = bankText ? Number(bankText) : null;
  return {
    // An account that started at £0.00 keeps that on record, but there is nothing to show.
    entries: rows.filter((e) => e.source !== "OPENING_BALANCE" || e.amount > 0).reverse(),
    balance,
    totalIn,
    totalOut,
    notOnStatement,
    outNotOnStatement,
    pendingProofs,
    bank: latest
      ? {
          balance: bankBalance,
          upTo: latest.lastDate,
          uploadedAt: latest.uploadedAt,
          // Only money the bank has shown is compared, so proofs still on their way do not cause a warning.
          differs: bankBalance !== null && bankBalance !== confirmed,
          confirmed,
        }
      : null,
  };
}

// ---------- corrections ----------

/**
 * The odayga can say who paid and change the description. Dates and amounts come from the
 * bank or an accepted proof and can never be changed. Every change is shown to everyone.
 */
export async function correctEntry(
  viewer: Viewer,
  groupId: string,
  entryId: string,
  input: { membershipId: string | null; description: string },
) {
  const loaded = await requireOdayga(viewer, groupId);
  const c = loaded.cipher;
  const entry = await db.entry.findFirst({ where: { id: entryId, groupId } });
  if (!entry) throw new GroupError("That line was not found.");
  if (entry.source === "OPENING_BALANCE") throw new GroupError("The opening balance comes from the bank and cannot be changed.");

  const names = await namesOf(loaded);
  const description = input.description.trim().replace(/\s+/g, " ");
  if (description.length < 2 || description.length > 140) throw new GroupError("The description must be 2 to 140 characters.");
  if (input.membershipId && !loaded.members.some((m) => m.membershipId === input.membershipId)) {
    throw new GroupError("Choose someone who is in the group now.");
  }
  if (input.membershipId && entry.direction !== "IN") throw new GroupError("Only money in has a payer.");
  if (entry.proofId && input.membershipId !== entry.membershipId) {
    throw new GroupError("This payment came with a proof, so its payer cannot be changed.");
  }

  const oldDescription = c.dec("description", entry.descriptionEnc);
  const changes: { field: string; old: string; now: string }[] = [];
  if (description !== oldDescription) changes.push({ field: "description", old: oldDescription, now: description });
  if ((input.membershipId ?? null) !== entry.membershipId) {
    const label = (id: string | null) => (id ? (names.get(id) ?? "Former member") : "Not known");
    changes.push({ field: "who paid", old: label(entry.membershipId), now: label(input.membershipId) });
  }
  if (!changes.length) throw new GroupError("Nothing was changed.");

  await db.$transaction([
    db.entry.update({
      where: { id: entryId },
      data: { descriptionEnc: c.enc("description", description), membershipId: input.membershipId },
    }),
    ...changes.map((ch) =>
      db.entryChange.create({
        data: { entryId, changedById: viewer.id, field: ch.field, oldEnc: c.enc("change-old", ch.old), newEnc: c.enc("change-new", ch.now) },
      }),
    ),
  ]);
  await audit({ action: "entry.corrected", actorId: viewer.id, targetType: "group", targetId: groupId, detail: { fields: changes.length } });
}

/** One line with its whole history of corrections, for the detail view. */
export async function entryHistory(loaded: LoadedGroup, entryId: string) {
  const c = loaded.cipher;
  const changes = await db.entryChange.findMany({
    where: { entryId, entry: { groupId: loaded.group.id } },
    orderBy: { at: "asc" },
  });
  const users = await db.membership.findMany({
    where: { groupId: loaded.group.id, userId: { in: [...new Set(changes.map((x) => x.changedById))] } },
  });
  const byUser = new Map(users.map((m) => [m.userId, c.dec("display-name", m.displayNameEnc)]));
  return changes.map((x) => ({
    at: x.at,
    by: byUser.get(x.changedById) ?? "The odayga",
    field: x.field,
    old: c.dec("change-old", x.oldEnc),
    now: c.dec("change-new", x.newEnc),
  }));
}
