import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { askToPay, closeAsk, openAsks } from "@/lib/asks";
import { createGroup, createInvite, joinGroup, loadGroup } from "@/lib/groups";
import { groupMoney } from "@/lib/money";

const run = `k${Date.now()}`;
async function person(name: string): Promise<Viewer> {
  const user = await db.user.create({
    data: { id: `${name}-${run}`, name, email: `${name}-${run}@example.test`, emailVerified: true, twoFactorEnabled: true },
  });
  return { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
}

let odayga: Viewer, amina: Viewer;
let groupId: string;
const load = async (v: Viewer) => (await loadGroup(v, groupId))!;

beforeAll(async () => {
  odayga = await person("Hodan");
  amina = await person("Amina");
  groupId = await createGroup(odayga, { name: "Ask fund", purpose: "", goal: "" });
  await joinGroup(amina, await createInvite(odayga, groupId, amina), true);
});
afterAll(async () => {
  await db.$disconnect();
});

describe("asking members to pay", () => {
  it("is only for the odayga, and checks the amount and date", async () => {
    await expect(askToPay(amina, groupId, { amount: "20", what: "January", dueOn: "", to: "everyone" })).rejects.toThrow("Only the odayga");
    await expect(askToPay(odayga, groupId, { amount: "x", what: "January", dueOn: "", to: "everyone" })).rejects.toThrow("pounds");
    await expect(askToPay(odayga, groupId, { amount: "20", what: "January", dueOn: "2020-01-01", to: "everyone" })).rejects.toThrow("later date");
  });

  it("shows to every member at once, encrypted in the database, without touching the balance", async () => {
    const id = await askToPay(odayga, groupId, { amount: "20", what: "January payment", dueOn: "2999-01-31", to: "everyone" });
    expect(await openAsks(await load(amina))).toMatchObject([{ id, amount: 2000, what: "January payment" }]);
    const raw = await db.paymentAsk.findUniqueOrThrow({ where: { id } });
    expect(raw.whatEnc).not.toContain("January");
    expect((await groupMoney(await load(amina))).balance).toBe(0);
    await expect(closeAsk(amina, groupId, id)).rejects.toThrow("Only the odayga");
    await closeAsk(odayga, groupId, id);
    expect(await openAsks(await load(amina))).toEqual([]);
  });

  it("can go to chosen members only, and nobody else sees it", async () => {
    const musa = await person("Musa");
    await joinGroup(musa, await createInvite(odayga, groupId, musa), true);
    const id = async (v: Viewer) => (await load(v)).me.membershipId;
    const ask = (to: string[]) => askToPay(odayga, groupId, { amount: "35", what: "Late payment", dueOn: "", to });
    await expect(ask([])).rejects.toThrow("Choose a member");
    await expect(ask(["someone-else"])).rejects.toThrow("Choose a member");
    await ask([await id(amina)]);
    expect(await openAsks(await load(amina))).toMatchObject([{ amount: 3500, everyone: false, to: [] }]);
    expect(await openAsks(await load(musa))).toEqual([]);
    expect(await openAsks(await load(odayga))).toMatchObject([{ to: ["Amina"] }]);
  });
});
