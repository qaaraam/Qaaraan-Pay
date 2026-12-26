import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { askToPay, closeAsk, openAsks } from "@/lib/asks";
import { startFeeCheckout, startMemberCheckout } from "@/lib/billing";
import { deleteMessage, editMessage, lastByChat, postMessage, readChat } from "@/lib/chat";
import { exportMyData } from "@/lib/data-rights";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import {
  cancelInvite,
  createGroup,
  createInvite,
  handOver,
  joinGroup,
  keepHead,
  leaveGroup,
  loadGroup,
  myGroups,
  openInvites,
  pausedIn,
  removeMember,
  stoppedIn,
  updateGroup,
} from "@/lib/groups";
import { cancelMoneyOut, correctEntry, decideProof, entryHistory, groupMoney, listProofs, openProofFile, recordMoneyOut, submitProof, undoProof, uploadStatement } from "@/lib/money";
import { findReport, reports } from "@/lib/report";
import { bankStatements, removeStatement } from "@/lib/statements";

/**
 * No group can see or change another group. Two groups with the same kinds of records; then people of one
 * try everything on the other: with its address, and with their own group's address but the other's records.
 */

const run = `iso${Date.now()}`;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("pretend picture")]);
const today = new Date().toISOString().slice(0, 10);

async function person(name: string): Promise<Viewer> {
  const id = `${name.toLowerCase()}-${run}`;
  const user = await db.user.create({ data: { id, name, email: `${id}@example.test`, emailVerified: true, twoFactorEnabled: true } });
  return { id, email: user.email, name, role: "USER", twoFactorEnabled: true };
}

/** A group with one of everything in it, every text carrying the group's own word. */
async function build(word: string) {
  const head = await person(`${word}Head`);
  const member = await person(`${word}Member`);
  const id = await createGroup(head, { name: `${word} fund`, purpose: `${word} purpose`, goal: "1000" });
  await joinGroup(member, await createInvite(head, id, member), true);
  const memberId = (await loadGroup(member, id))!.me.membershipId;
  await createInvite(head, id, { name: `${word}Guest`, email: `${word.toLowerCase()}guest@example.test` });
  const proof = (note: string) => submitProof(member, id, { amount: "20", paidOn: today, note, file: { bytes: PNG, name: `${word}.png` } });
  const accepted = await proof(`${word} accepted`);
  await decideProof(head, id, accepted, "accept", "");
  const waiting = await proof(`${word} waiting`);
  await recordMoneyOut(head, id, { amount: "7", paidOn: today, what: `${word} spending` });
  await uploadStatement(head, id, { name: "may.csv", text: `Date,Description,Amount,Balance\n01/05/2025,${word} bank line,50.00,50.00` });
  await askToPay(head, id, { amount: "5", what: `${word} ask`, dueOn: "", to: "everyone" });
  await postMessage(member, id, `${word} hello`);
  await postMessage(member, id, `${word} private`, (await loadGroup(head, id))!.me.membershipId);
  const first = (where: object) => ({ where: { groupId: id, ...where }, select: { id: true } });
  return {
    word, head, member, id, memberId, accepted, waiting,
    proofEntry: (await db.entry.findFirstOrThrow(first({ proofId: accepted }))).id,
    outEntry: (await db.entry.findFirstOrThrow(first({ source: "MANUAL" }))).id,
    bankEntry: (await db.entry.findFirstOrThrow(first({ source: "STATEMENT" }))).id,
    statement: (await db.statement.findFirstOrThrow(first({}))).id,
    ask: (await db.paymentAsk.findFirstOrThrow(first({}))).id,
    message: (await db.message.findFirstOrThrow(first({ toMembershipId: null }))).id,
    invite: (await db.invite.findFirstOrThrow(first({ usedAt: null }))).id,
  };
}
type Built = Awaited<ReturnType<typeof build>>;
let red: Built, blue: Built;

/** Everything stored for a group, to show that nothing in it was touched. */
async function snapshot(id: string) {
  const where = { groupId: id };
  const orderBy = { id: "asc" as const };
  return JSON.stringify([
    await db.group.findUnique({ where: { id } }),
    await db.membership.findMany({ where, orderBy }),
    await db.invite.findMany({ where, orderBy }),
    await db.proof.findMany({ where, orderBy }),
    await db.entry.findMany({ where, orderBy, include: { changes: true, statementLines: true } }),
    await db.statement.findMany({ where, orderBy }),
    await db.paymentAsk.findMany({ where, orderBy }),
    await db.message.findMany({ where, orderBy }),
  ]);
}

beforeAll(async () => {
  red = await build("Crimson");
  blue = await build("Azure");
});
afterAll(async () => {
  await db.$disconnect();
});

describe("one group cannot reach another", () => {
  it("cannot open it, whatever their role in their own group", async () => {
    for (const viewer of [blue.head, blue.member]) {
      expect(await loadGroup(viewer, red.id)).toBeNull();
      expect(await pausedIn(viewer, red.id)).toBeNull();
      expect(await stoppedIn(viewer, red.id)).toBeNull();
      expect((await myGroups(viewer)).map((g) => g.id)).toEqual([blue.id]);
      expect(await openProofFile(viewer, red.id, red.accepted)).toBeNull();
    }
  });

  it("cannot do anything to it, by its own address", async () => {
    const before = await snapshot(red.id);
    const file = { bytes: PNG, name: "x.png" };
    for (const v of [blue.head, blue.member]) {
      const tries = [
        () => updateGroup(v, red.id, { name: "Taken over", purpose: "", goal: "" }),
        () => createInvite(v, red.id, blue.member),
        () => cancelInvite(v, red.id, red.invite),
        () => removeMember(v, red.id, red.memberId, "a good reason"),
        () => handOver(v, red.id, red.memberId),
        () => keepHead(v, red.id),
        () => leaveGroup(v, red.id),
        () => submitProof(v, red.id, { amount: "1", paidOn: today, note: "", file }),
        () => decideProof(v, red.id, red.waiting, "accept", ""),
        () => undoProof(v, red.id, red.proofEntry),
        () => recordMoneyOut(v, red.id, { amount: "1", paidOn: today, what: "take" }),
        () => cancelMoneyOut(v, red.id, red.outEntry),
        () => correctEntry(v, red.id, red.bankEntry, { membershipId: null, description: "changed" }),
        () => uploadStatement(v, red.id, { name: "a.csv", text: "Date,Description,Amount\n01/06/2025,x,1.00" }),
        () => removeStatement(v, red.id, red.statement),
        () => askToPay(v, red.id, { amount: "1", what: "pay me", dueOn: "", to: "everyone" }),
        () => closeAsk(v, red.id, red.ask),
        () => postMessage(v, red.id, "hello"),
        () => editMessage(v, red.id, red.message, "changed"),
        () => deleteMessage(v, red.id, red.message),
        () => startFeeCheckout(v, red.id, "http://x"),
        () => startMemberCheckout(v, red.id, "http://x"),
      ];
      for (const go of tries) await expect(go(), go.toString()).rejects.toThrow(/odayga|not in this group/);
    }
    expect(await snapshot(red.id)).toBe(before);
  });

  it("cannot reach its records through their own group's address", async () => {
    const before = await snapshot(red.id);
    const v = blue.head;
    const own = (await loadGroup(v, blue.id))!;
    const tries = [
      () => cancelInvite(v, blue.id, red.invite),
      () => removeMember(v, blue.id, red.memberId, "a good reason"),
      () => handOver(v, blue.id, red.memberId),
      () => decideProof(v, blue.id, red.waiting, "accept", ""),
      () => undoProof(v, blue.id, red.proofEntry),
      () => cancelMoneyOut(v, blue.id, red.outEntry),
      () => correctEntry(v, blue.id, red.bankEntry, { membershipId: null, description: "changed" }),
      () => correctEntry(v, blue.id, blue.bankEntry, { membershipId: red.memberId, description: "changed" }),
      () => removeStatement(v, blue.id, red.statement),
      () => askToPay(v, blue.id, { amount: "1", what: "pay me", dueOn: "", to: [red.memberId] }),
      () => closeAsk(v, blue.id, red.ask),
      () => postMessage(v, blue.id, "hello", red.memberId),
      () => postMessage(v, blue.id, "hello", null, red.message),
      () => editMessage(v, blue.id, red.message, "changed"),
      () => deleteMessage(v, blue.id, red.message),
    ];
    for (const go of tries) await expect(go(), go.toString()).rejects.toThrow(/not found|not in the group|in the group now|Choose a member|no longer waiting/);
    expect(await openProofFile(v, blue.id, red.accepted)).toBeNull();
    expect(await findReport(own, red.statement)).toBeNull();
    expect(await entryHistory(own, red.bankEntry)).toEqual([]);
    expect(await readChat(own, red.memberId)).toEqual([]);
    expect(await snapshot(red.id)).toBe(before);
  });

  it("nothing a person can read mentions the other group", async () => {
    for (const [mine, other] of [[blue, red], [red, blue]] as const) {
      for (const viewer of [mine.head, mine.member]) {
        const loaded = (await loadGroup(viewer, mine.id))!;
        const money = await groupMoney(loaded);
        const seen = JSON.stringify([
          await myGroups(viewer), loaded, money,
          await bankStatements(loaded, money.entries), await reports(loaded), await listProofs(viewer, loaded),
          await openAsks(loaded), await openInvites(loaded), await readChat(loaded), [...(await lastByChat(loaded)).people],
          await exportMyData(viewer),
        ]);
        expect(seen).toContain(mine.word);
        expect(seen.toLowerCase()).not.toContain(other.word.toLowerCase());
        expect(seen).not.toContain(other.id);
      }
    }
  });

  it("only the odayga sees who was invited", async () => {
    expect(await openInvites((await loadGroup(red.member, red.id))!)).toEqual([]);
    expect(await openInvites((await loadGroup(red.head, red.id))!)).toHaveLength(1);
  });

  it("one group's key does not open another group's data", async () => {
    const mine = (await loadGroup(blue.head, blue.id))!.cipher;
    const theirs = await db.group.findUniqueOrThrow({ where: { id: red.id } });
    expect(() => mine.dec("name", theirs.nameEnc)).toThrow();
  });
});
