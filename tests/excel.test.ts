import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readBankCsv } from "@/lib/bank-csv";
import { OldExcelError, excelToCsv } from "@/lib/excel";

const bytes = (text: string) => new TextEncoder().encode(text);
const short = (csv: string) => readBankCsv(csv).lines.map((l) => [l.date, l.description, l.amount, l.balance]);
const right = [
  ["2026-06-03", 'GAS CO, "North"', -3115, 96885],
  ["2026-06-04", "CLIENT", 87020, 183905],
  ["2026-06-14", "A SCHOOL", -60000, 123905],
];

describe("Excel statements", () => {
  it("reads the sheet with the payments, not the cover sheet", async () => {
    const csv = await excelToCsv(new Uint8Array(readFileSync("tests/files/made-up-statement.xlsx")));
    expect(short(csv)).toEqual(right);
  });

  it("reads a web page or plain text that a bank named .xls", async () => {
    const web = "<table><tr><th>Date</th><th>Description</th><th>Amount</th></tr><tr><td>03/06/2026</td><td>A &amp; B</td><td>&pound;1,250.50</td></tr></table>";
    expect(short(await excelToCsv(bytes(web)))).toEqual([["2026-06-03", "A & B", 125050, null]]);
    expect(short(await excelToCsv(bytes("Date\tDescription\tAmount\n03/06/2026\tA\t-1.50")))).toEqual([["2026-06-03", "A", -150, null]]);
  });

  it("says so when the file is an old Excel type or has a password", async () => {
    await expect(excelToCsv(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).rejects.toThrow(OldExcelError);
  });
});
