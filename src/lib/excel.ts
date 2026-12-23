import { readBankCsv, splitCsv } from "@/lib/bank-csv";

/**
 * Turns an Excel bank statement into the CSV the app already reads. It runs in the browser.
 * Some banks give a web page or plain text the name ".xls", so the file's own first bytes decide what it is.
 */

/** An old .xls file, or an Excel file with a password. Neither can be opened here. */
export class OldExcelError extends Error {}

type Cell = string | number | boolean | Date | null | undefined;

const DAY_MS = 86_400_000;
const quote = (text: string) => `"${text.replace(/\s+/g, " ").trim().replace(/"/g, '""')}"`;

function cellText(value: Cell, isDate: boolean): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value !== "number") return String(value);
  // A date with no date format is only a count of days since 30 December 1899.
  if (isDate && value > 20_000 && value < 80_000) return new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * DAY_MS).toISOString().slice(0, 10);
  // Excel keeps 0.1 + 0.2 as 0.30000000000000004. Money has two decimals.
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function rowsToCsv(rows: Cell[][]): string {
  const header = rows.slice(0, 15).find((r) => r.some((c) => typeof c === "string" && /date/i.test(c))) ?? [];
  const dates = header.map((c) => typeof c === "string" && /date/i.test(c));
  return rows.map((r) => r.map((c, i) => quote(cellText(c, dates[i] ?? false))).join(",")).join("\n");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", pound: "£" };

function webTable(html: string): string[][] {
  const plain = (cell: string) =>
    cell
      .replace(/<[^>]*>/g, " ")
      .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
      .replace(/&(\w+);/g, (all, name: string) => ENTITIES[name.toLowerCase()] ?? all);
  return [...html.matchAll(/<tr[\s>][\s\S]*?<\/tr>/gi)].map((row) => [...row[0].matchAll(/<t[dh][\s>][\s\S]*?<\/t[dh]>/gi)].map((c) => plain(c[0])));
}

export async function excelToCsv(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new OldExcelError();
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    const text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : "utf-8").decode(bytes);
    if (/<t(able|r)[\s>]/i.test(text)) return rowsToCsv(webTable(text));
    return text.split("\n", 1)[0]!.includes("\t") ? rowsToCsv(text.split(/\r?\n/).map((l) => l.split("\t"))) : text;
  }
  const { default: readSheets } = await import("read-excel-file/universal-single-thread");
  const sheets = (await readSheets(bytes)).map((s) => rowsToCsv(s.data as Cell[][]));
  // A workbook can have a cover sheet: use the sheet with the most payments.
  const best = sheets.map((csv) => ({ csv, n: readBankCsv(csv).lines.length })).sort((a, b) => b.n - a.n)[0];
  return best?.csv ?? "";
}

/** Whether the converted file has anything in it at all. */
export const hasRows = (csv: string) => splitCsv(csv).length > 1;
