import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { balancesOf, parseMoney, parseUkDate, readBankCsv } from "@/lib/bank-csv";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import {
  correctEntry,
  decideProof,
  entryHistory,
  groupMoney,
  listProofs,
  memberReference,
  openProofFile,
  sniffFileType,
  submitProof,
  recordMoneyOut,
  uploadStatement,
} from "@/lib/money";
import { bankStatements, removedStatements, removeStatement, statementGaps } from "@/lib/statements";

const run = `m${Date.now()}`;
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const PDF = Buffer.from("%PDF-1.4\n%test\n");

async function person(name: string): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true },
  });
  return { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
}

let odayga: Viewer, amina: Viewer, musa: Viewer, outsider: Viewer;
let groupId: string;
const load = async (v: Viewer) => (await loadGroup(v, groupId))!;

beforeAll(async () => {
  odayga = await person("Hodan");
  amina = await person("Amina");
  musa = await person("Musa");
  outsider = await person("Outsider");
  groupId = await createGroup(odayga, { name: "Money fund", purpose: "", goal: "1000" });
  await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
  await joinGroup(musa, await createInvite(odayga, groupId, musa), true);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("reading bank files", () => {
  it("reads UK dates and amounts", () => {
    expect(parseUkDate("13/12/2026")).toBe("2026-12-13");
    expect(parseUkDate("13 Dec 2026")).toBe("2026-12-13");
    expect(parseUkDate("2026-12-13")).toBe("2026-12-13");
    expect(parseUkDate("31/02/2026")).toBeNull();
    expect(parseMoney("£1,234.50")).toBe(123450);
    expect(parseMoney("(12.00)")).toBe(-1200);
    expect(parseMoney("12.00 DR")).toBe(-1200);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("abc")).toBeNaN();
  });

  it("reads separate paid in and paid out columns, newest first, with a balance", () => {
    const csv = readBankCsv(
      [
        "Date,Description,Paid out,Paid in,Balance",
        "03/12/2026,ROOF CO,200.00,,350.00",
        '02/12/2026,"AMINA, AM01",,50.00,550.00',
        "01/12/2026,MUSA,,100.00,500.00",
      ].join("\n"),
    );
    expect(csv.problems).toEqual([]);
    expect(csv.lines.map((l) => l.amount)).toEqual([-20000, 5000, 10000]);
    expect(csv.lines[1]!.description).toBe("AMINA, AM01");
    expect(balancesOf(csv)).toMatchObject({ closing: 35000, opening: 40000, firstDate: "2026-12-01", lastDate: "2026-12-03" });
  });

  it("reports lines it cannot read instead of guessing", () => {
    const csv = readBankCsv("Date,Description,Amount\n01/12/2026,OK,10.00\nnot a date,X,5\n02/12/2026,Bad,ten");
    expect(csv.lines).toHaveLength(1);
    expect(csv.problems).toHaveLength(2);
  });

  it("refuses a file without a date column", () => {
    expect(readBankCsv("a,b\n1,2").problems[0]).toMatch(/Date/);
  });
});

describe("proof of payment", () => {
  let proofId: string;

  it("checks the file's real type", () => {
    expect(sniffFileType(PNG)).toBe("image/png");
    expect(sniffFileType(PDF)).toBe("application/pdf");
    expect(sniffFileType(Buffer.from("<html>"))).toBeNull();
  });

  it("refuses a file that is not a photo or PDF", async () => {
    await expect(
      submitProof(amina, groupId, { amount: "50", paidOn: "2026-12-01", note: "", file: { bytes: Buffer.from("<script>"), name: "x.png" } }),
    ).rejects.toThrow("photo");
  });

  it("refuses an outsider and a date in the future", async () => {
    const file = { bytes: PNG, name: "p.png" };
    await expect(submitProof(outsider, groupId, { amount: "50", paidOn: "2026-12-01", note: "", file })).rejects.toThrow("not in this group");
    await expect(submitProof(amina, groupId, { amount: "50", paidOn: "2999-01-01", note: "", file })).rejects.toThrow("today or earlier");
  });

  it("stores the proof encrypted and keeps it pending", async () => {
    proofId = await submitProof(amina, groupId, { amount: "50", paidOn: "2026-12-02", note: "December", file: { bytes: PNG, name: "bank.png" } });
    const raw = await db.proof.findUniqueOrThrow({ where: { id: proofId } });
    expect(raw.status).toBe("PENDING");
    expect(raw.amountEnc).not.toContain("5000");
    expect(Buffer.from(raw.fileEnc).includes(PNG)).toBe(false);
    expect((await groupMoney(await load(odayga))).balance).toBe(0);
  });

  it("lets only the sender and the odayga open the file", async () => {
    expect((await openProofFile(amina, groupId, proofId))!.bytes.equals(PNG)).toBe(true);
    expect((await openProofFile(odayga, groupId, proofId))!.type).toBe("image/png");
    expect(await openProofFile(musa, groupId, proofId)).toBeNull();
    expect(await openProofFile(outsider, groupId, proofId)).toBeNull();
  });

  it("shows members only their own proofs", async () => {
    expect(await listProofs(musa, await load(musa))).toHaveLength(0);
    expect(await listProofs(odayga, await load(odayga))).toHaveLength(1);
  });

  it("only the odayga decides, and a rejection needs a reason", async () => {
    await expect(decideProof(amina, groupId, proofId, "accept", "")).rejects.toThrow("Only the odayga");
    await expect(decideProof(odayga, groupId, proofId, "reject", "no")).rejects.toThrow("reason");
  });

  it("puts an accepted proof in the statement once", async () => {
    await decideProof(odayga, groupId, proofId, "accept", "");
    await expect(decideProof(odayga, groupId, proofId, "accept", "")).rejects.toThrow("already");
    const money = await groupMoney(await load(musa));
    expect(money.balance).toBe(5000);
    expect(money.entries[0]).toMatchObject({ who: "Amina", source: "PROOF", onBankStatement: false });
  });

  it("shows the member the reason for a rejection", async () => {
    const id = await submitProof(musa, groupId, { amount: "20", paidOn: "2026-12-02", note: "", file: { bytes: PDF, name: "p.pdf" } });
    await decideProof(odayga, groupId, id, "reject", "The screenshot shows a different account.");
    const mine = await listProofs(musa, await load(musa));
    expect(mine[0]).toMatchObject({ status: "REJECTED", rejectReason: "The screenshot shows a different account." });
  });
});

describe("bank statements", () => {
  const musaRef = () => memberReference(musaMembership);
  let musaMembership: string;

  beforeAll(async () => {
    musaMembership = (await load(musa)).me.membershipId;
  });

  const file = () => ({
    name: "statement.csv",
    text: [
      "Date,Description,Amount,Balance",
      "01/12/2026,MONEY ALREADY THERE,0.00,100.00",
      "02/12/2026,AMINA TRANSFER,50.00,150.00",
      `02/12/2026,FP ${musaRef()},30.00,180.00`,
      "03/12/2026,STRANGER,25.00,205.00",
      "04/12/2026,ROOF SURVEY,-45.00,160.00",
    ].join("\n"),
  });

  it("is only for the odayga", async () => {
    await expect(uploadStatement(amina, groupId, file())).rejects.toThrow("Only the odayga");
  });

  it("matches the accepted proof, adds the rest, links a reference, and agrees with the bank", async () => {
    const r = await uploadStatement(odayga, groupId, file());
    expect(r).toMatchObject({ lines: 4, matched: 1, added: 3, skipped: 0 });
    const money = await groupMoney(await load(odayga));
    // 100 opening + 50 Amina + 30 Musa + 25 stranger - 45 survey
    expect(money.balance).toBe(16000);
    expect(money.bank).toMatchObject({ balance: 16000, differs: false });
    expect(money.entries.find((e) => e.description.includes(musaRef()))?.who).toBe("Musa");
    expect(money.entries.find((e) => e.description === "STRANGER")?.who).toBeNull();
    expect(money.entries.filter((e) => e.who === "Amina")).toHaveLength(1);
  });

  it("does not count the same file twice", async () => {
    const r = await uploadStatement(odayga, groupId, file());
    expect(r).toMatchObject({ added: 0, matched: 0, skipped: 4 });
    expect((await groupMoney(await load(odayga))).balance).toBe(16000);
  });

  it("warns everyone when the app and the bank disagree", async () => {
    await uploadStatement(odayga, groupId, { name: "gap.csv", text: "Date,Description,Amount,Balance\n10/12/2026,LATE,10.00,999.00" });
    const money = await groupMoney(await load(amina));
    expect(money.bank).toMatchObject({ balance: 99900, differs: true });
  });

  it("a later proof attaches to the bank line instead of adding it again", async () => {
    const before = (await groupMoney(await load(odayga))).balance;
    const id = await submitProof(musa, groupId, { amount: "30", paidOn: "2026-12-02", note: "", file: { bytes: PNG, name: "p.png" } });
    await decideProof(odayga, groupId, id, "accept", "");
    expect((await groupMoney(await load(odayga))).balance).toBe(before);
  });
});

describe("corrections", () => {
  it("lets the odayga say who paid, shows the change to everyone, and never changes the amount", async () => {
    const odaygaView = await load(odayga);
    const stranger = (await groupMoney(odaygaView)).entries.find((e) => e.description === "STRANGER")!;
    const aminaId = odaygaView.members.find((m) => m.name === "Amina")!.membershipId;
    await expect(correctEntry(amina, groupId, stranger.id, { membershipId: aminaId, description: "STRANGER" })).rejects.toThrow("Only the odayga");
    await correctEntry(odayga, groupId, stranger.id, { membershipId: aminaId, description: "Amina, cash paid in" });

    const memberView = await load(musa);
    const after = (await groupMoney(memberView)).entries.find((e) => e.id === stranger.id)!;
    expect(after).toMatchObject({ who: "Amina", amount: 2500, description: "Amina, cash paid in", corrections: 2 });
    const history = await entryHistory(memberView, stranger.id);
    expect(history.map((h) => h.field).sort()).toEqual(["description", "who paid"]);
    expect(history.find((h) => h.field === "who paid")).toMatchObject({ old: "Not known", now: "Amina", by: "Hodan" });
  });

  it("does not let money out have a payer, or change a proof's payer", async () => {
    const view = await load(odayga);
    const entries = (await groupMoney(view)).entries;
    const out = entries.find((e) => e.direction === "OUT")!;
    const musaId = view.members.find((m) => m.name === "Musa")!.membershipId;
    await expect(correctEntry(odayga, groupId, out.id, { membershipId: musaId, description: "x survey" })).rejects.toThrow("Only money in");
    const fromProof = entries.find((e) => e.source === "PROOF")!;
    await expect(correctEntry(odayga, groupId, fromProof.id, { membershipId: musaId, description: "Payment" })).rejects.toThrow("proof");
  });
});

describe("bank files out of order", () => {
  it("takes the balance from the newest date, whatever order the lines are in", () => {
    const csv = readBankCsv("Date,Description,Amount,Balance\n05/12/2026,B,-45.00,105.00\n13/12/2026,C,50.00,155.00\n02/12/2026,A,100.00,150.00");
    expect(balancesOf(csv)).toMatchObject({ closing: 15500, lastDate: "2026-12-13", firstDate: "2026-12-02", opening: 5000 });
  });
});

describe("the balance from the bank", () => {
  const start = async (name: string) => {
    const who = await person(name);
    const id = await createGroup(who, { name: `${name} fund`, purpose: "", goal: "" });
    const add = (file: string, ...rows: string[]) => uploadStatement(who, id, { name: file, text: ["Date,Description,Amount,Balance", ...rows].join("\n") });
    return { add, money: async () => groupMoney((await loadGroup(who, id))!) };
  };

  it("finds the money that was there before, when the first line has no balance", async () => {
    const { add, money } = await start("Blank");
    await add("a.csv", "01/12/2026,A,100.00,", "01/12/2026,B,-40.00,1060.00", "14/12/2026,C,50.00,1110.00");
    const m = await money();
    // Money in minus money out leaves out what was already there; the balance includes it.
    expect(m).toMatchObject({ balance: 111000, totalIn: 15000, totalOut: 4000 });
    expect(m.bank).toMatchObject({ balance: 111000, differs: false });
  });

  it("is put right by a later upload when the first file had no balance", async () => {
    const { add, money } = await start("Later");
    await add("a.csv", "01/12/2026,A,100.00,", "02/12/2026,B,-40.00,");
    expect((await money()).balance).toBe(6000);
    await add("a.csv", "01/12/2026,A,100.00,", "02/12/2026,B,-40.00,1060.00");
    expect(await money()).toMatchObject({ balance: 106000, totalIn: 10000, bank: { differs: false } });
  });

  it("stays right when an earlier month is added afterwards, and still warns about a gap", async () => {
    const { add, money } = await start("Back");
    await add("nov.csv", "05/11/2026,N,10.00,210.00");
    await add("oct.csv", "05/10/2026,O,50.00,200.00");
    expect(await money()).toMatchObject({ balance: 21000, bank: { balance: 21000, differs: false } });
    await add("aug.csv", "05/08/2026,G,1.00,100.00");
    expect((await money()).bank).toMatchObject({ differs: true });
  });

  it("does not count a payment again when the same statement comes as CSV and then PDF", async () => {
    const { add, money } = await start("Kinds");
    await add("a.csv", "01/12/2026,FPI AMINA,20.00,120.00", "01/12/2026,FPI MUSA,20.00,140.00");
    expect(await add("a.pdf", "01/12/2026,Amina Ali,20.00,120.00", "01/12/2026,Musa,20.00,140.00", "02/12/2026,New,5.00,145.00")).toMatchObject({ skipped: 2, added: 1 });
    expect(await money()).toMatchObject({ balance: 14500, bank: { differs: false } });
  });
});

describe("each statement on its own", () => {
  it("keeps its own dates, payments and balances, also when dates overlap or it is added again", async () => {
    const who = await person("Apart");
    const id = await createGroup(who, { name: "Apart fund", purpose: "", goal: "" });
    const add = (file: string, ...rows: string[]) => uploadStatement(who, id, { name: file, text: ["Date,Description,Amount,Balance", ...rows].join("\n") });
    const list = async () => {
      const loaded = (await loadGroup(who, id))!;
      return bankStatements(loaded, (await groupMoney(loaded)).entries);
    };
    const oct = ["01/10/2026,A,50.00,150.00", "31/10/2026,B,-20.00,130.00"];
    await add("oct.csv", ...oct);
    await add("nov.csv", "31/10/2026,B,-20.00,130.00", "31/10/2026,C,5.00,135.00", "30/11/2026,D,10.00,145.00");
    await add("oct.csv", ...oct);
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const all = await list();
    expect(all.map((x) => [day(x.from), day(x.to), x.opening, x.totalIn, x.totalOut, x.closing, x.differs])).toEqual([
      ["2026-10-31", "2026-11-30", 15000, 1500, 2000, 14500, false],
      ["2026-10-01", "2026-10-31", 10000, 5000, 2000, 13000, false],
    ]);
    expect(all[1]!.entries.map((e) => [e.description, e.balanceAfter])).toEqual([["B", 13000], ["A", 15000]]);
  });

  it("names the gap between two statements, and nothing when they carry on", async () => {
    const who = await person("Gap");
    const id = await createGroup(who, { name: "Gap fund", purpose: "", goal: "" });
    const add = (file: string, row: string) => uploadStatement(who, id, { name: file, text: `Date,Description,Amount,Balance\n${row}` });
    const gaps = async () => {
      const loaded = (await loadGroup(who, id))!;
      return statementGaps(await bankStatements(loaded, (await groupMoney(loaded)).entries)).map((g) => [g.closing, g.opening]);
    };
    await add("may.csv", "14/05/2025,A,100.00,500.00");
    await add("jun.csv", "10/06/2025,B,-50.00,450.00");
    expect(await gaps()).toEqual([]);
    await add("sep.csv", "17/09/2026,C,-10.00,20.00");
    expect(await gaps()).toEqual([[45000, 3000]]);
  });

  it("can be removed by the odayga, and the totals go back to what they were", async () => {
    const who = await person("Undo");
    const amina = await person("Seer");
    const id = await createGroup(who, { name: "Undo fund", purpose: "", goal: "" });
    await joinGroup(amina, await createInvite(who, id, amina), true);
    const add = (file: string, ...rows: string[]) => uploadStatement(who, id, { name: file, text: ["Date,Description,Amount,Balance", ...rows].join("\n") });
    const load = async (v = who) => (await loadGroup(v, id))!;
    const money = async () => groupMoney(await load());
    const list = async () => bankStatements(await load(), (await money()).entries);
    await add("may.csv", "01/05/2025,A,100.00,500.00", "14/05/2025,SHARED,-20.00,480.00");
    const right = await money();
    await recordMoneyOut(who, id, { amount: "7", paidOn: "2026-09-16", what: "Bus" });

    // Earlier and later than the right one, and sharing a payment with it.
    await add("old.csv", "01/01/2025,OLD,1.00,9.00");
    const wrong = ["14/05/2025,SHARED,-20.00,33.00", "17/09/2026,BUS,-7.00,26.00", "18/09/2026,X,4.00,30.00"];
    await add("wrong.csv", ...wrong);
    await add("wrong.csv", ...wrong);
    expect((await money()).bank).toMatchObject({ differs: true });

    const [newest, , oldest] = await list();
    await expect(removeStatement(amina, id, newest!.id)).rejects.toThrow("Only the odayga");
    await removeStatement(who, id, newest!.id);
    await removeStatement(who, id, oldest!.id);
    await expect(removeStatement(who, id, newest!.id)).rejects.toThrow("not found");

    const now = await money();
    expect(now).toMatchObject({ balance: right.balance - 700, totalIn: 10000, totalOut: 2700, outNotOnStatement: 700, bank: { balance: 48000, differs: false } });
    expect(await list()).toHaveLength(1);
    expect(await removedStatements(await load(amina))).toHaveLength(3);

    // The right file can be added again afterwards.
    await add("wrong.csv", "18/09/2026,X,4.00,484.00");
    expect((await list()).length).toBe(2);
    await removeStatement(who, id, (await list())[0]!.id);
    await removeStatement(who, id, (await list())[0]!.id);
    expect(await money()).toMatchObject({ balance: -700, bank: null });
  });
});
