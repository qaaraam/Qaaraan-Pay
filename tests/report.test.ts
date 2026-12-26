import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { db } from "@/lib/db";
import type { Viewer } from "@/lib/dal";
import { createGroup, loadGroup } from "@/lib/groups";
import { recordMoneyOut, uploadStatement } from "@/lib/money";
import { findReport, reports } from "@/lib/report";
import { reportPdf } from "@/lib/report-pdf";
import { spendingKind } from "@/lib/spending";
import { en, type Key } from "@/i18n/en";
import { fmt } from "@/i18n/format";

const t = Object.assign((key: Key, vars?: Record<string, string | number>) => fmt(en[key], vars), { lang: "en" as const });
let viewer: Viewer;
let groupId: string;
const load = async () => (await loadGroup(viewer, groupId))!;

async function textOf(bytes: Uint8Array) {
  const doc = await getDocument({ data: new Uint8Array(bytes) }).promise;
  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const { items } = await (await doc.getPage(i)).getTextContent();
    text += items.map((x) => ("str" in x ? x.str : "")).join(" ") + "\n";
  }
  return { text: text.replace(/\s+/g, " "), pages: doc.numPages };
}

beforeAll(async () => {
  const id = `report-${Date.now()}`;
  const user = await db.user.create({ data: { id, name: "Hodan", email: `${id}@example.test`, emailVerified: true, twoFactorEnabled: true } });
  viewer = { id: user.id, email: user.email, name: user.name, role: "USER", twoFactorEnabled: true };
  groupId = await createGroup(viewer, { name: "Report fund", purpose: "", goal: "" });
  await uploadStatement(viewer, groupId, {
    name: "a.csv",
    text: "Date,Description,Amount,Balance\n15/04/2025,AMINA ALI,100.00,1100.00\n30/04/2025,ROOF REPAIR,-250.00,850.00\n14/05/2025,SHOP 12,-30.50,819.50",
  });
});
afterAll(async () => {
  await db.$disconnect();
});

describe("monthly report", () => {
  it("has one report for each bank statement and each calendar month, with the right sums", async () => {
    const { statements, months } = await reports(await load());
    expect(statements).toHaveLength(1);
    expect(statements[0]).toMatchObject({ opening: 100000, totalIn: 10000, countIn: 1, totalOut: 28050, countOut: 2, closing: 81950, differs: false });
    expect(statements[0]!.spending.map((g) => [g.kind, g.total])).toEqual([["building", 25000], ["other", 3050]]);
    expect(months.map((m) => [m.period, m.opening, m.totalIn, m.totalOut, m.closing])).toEqual([
      ["2025-05", 85000, 0, 3050, 81950],
      ["2025-04", 100000, 10000, 25000, 85000],
    ]);
  });

  it("makes a PDF with the figures and the spending, but not who paid in", async () => {
    const loaded = await load();
    const { text } = await textOf(await reportPdf((await findReport(loaded, "2025-04"))!, loaded.group.name, t));
    for (const part of ["Report fund", "1 April 2025 to 30 April 2025", "£1,000.00", "£100.00", "£250.00", "-£150.00", "£850.00", "ROOF REPAIR", "Building and repairs"]) {
      expect(text).toContain(part);
    }
    expect(text).not.toMatch(/amina/i);
  });

  it("copes with other alphabets, very long words and many payments", async () => {
    await recordMoneyOut(viewer, groupId, { amount: "5", paidOn: "2025-06-02", what: `شكرا 🎉 ${"x".repeat(100)}` });
    const loaded = await load();
    const report = (await findReport(loaded, "2025-06"))!;
    const spent = report.spending[0]!;
    spent.lines = Array.from({ length: 80 }, () => spent.lines[0]!);
    expect((await textOf(await reportPdf(report, "صندوق", t))).pages).toBeGreaterThan(2);
  });

  it("finds nothing for a month or statement that is not this group's", async () => {
    const loaded = await load();
    expect(await findReport(loaded, "2024-01")).toBeNull();
    expect(await findReport(loaded, "00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("puts payments into groups by whole words", () => {
    expect(spendingKind("COFFEE SHOP")).toBe("other");
    expect(spendingKind("Monthly fee")).toBe("fees");
    expect(spendingKind("HALL HIRE")).toBe("food");
  });
});
