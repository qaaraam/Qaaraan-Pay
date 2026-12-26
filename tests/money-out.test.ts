import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import { cancelMoneyOut, entryHistory, groupMoney, recordMoneyOut, uploadStatement } from "@/lib/money";

const run = `o${Date.now()}`;

async function person(name: string): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true },
  });
  return { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
}

let odayga: Viewer, amina: Viewer;
let groupId: string;
const money = async () => groupMoney((await loadGroup(odayga, groupId))!);
const out = (amount: string, what = "Roof repair") => recordMoneyOut(odayga, groupId, { amount, paidOn: "2026-12-02", what });

beforeAll(async () => {
  odayga = await person("Hodan");
  amina = await person("Amina");
  groupId = await createGroup(odayga, { name: "Out fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("money out recorded by the odayga", () => {
  it("is only for the odayga", async () => {
    await expect(recordMoneyOut(amina, groupId, { amount: "5", paidOn: "2026-12-02", what: "Food" })).rejects.toThrow("Only the odayga");
  });

  it("shows in the statement and lowers the balance", async () => {
    expect(await out("200")).toBe("saved");
    const m = await money();
    expect(m).toMatchObject({ balance: -20000, totalOut: 20000, outNotOnStatement: 20000, notOnStatement: 0 });
    expect(m.entries[0]).toMatchObject({ source: "MANUAL", direction: "OUT", onBankStatement: false });
  });

  it("is not counted again when the bank statement shows it, or if typed again", async () => {
    await uploadStatement(odayga, groupId, {
      name: "a.csv",
      text: "Date,Description,Amount,Balance\n01/12/2026,MUSA,500.00,500.00\n03/12/2026,ROOF CO,-200.00,300.00",
    });
    const m = await money();
    expect(m).toMatchObject({ balance: 30000, totalOut: 20000, outNotOnStatement: 0 });
    expect(m.bank).toMatchObject({ differs: false });
    expect(await out("200")).toBe("on-bank");
    expect((await money()).balance).toBe(30000);
  });

  it("can be cancelled while the bank has not shown it, and stays in the list", async () => {
    await out("40", "Wrong one");
    const id = (await money()).entries.find((e) => e.description === "Wrong one")!.id;
    await cancelMoneyOut(odayga, groupId, id);
    const m = await money();
    expect(m.balance).toBe(30000);
    expect(m.entries.find((e) => e.id === id)).toMatchObject({ amount: 0, description: "Cancelled (was £40.00): Wrong one" });
    expect((await entryHistory((await loadGroup(odayga, groupId))!, id))[0]).toMatchObject({ field: "amount", now: "£0.00" });
    await expect(cancelMoneyOut(odayga, groupId, id)).rejects.toThrow("not found");
  });
});
