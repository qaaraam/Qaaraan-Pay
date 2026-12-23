/**
 * Reads a bank statement saved as CSV. UK banks differ, so this looks for the columns by name:
 * a date, a description, and either one signed amount or separate "in" and "out" columns,
 * plus a balance column when there is one. It never guesses an amount: a line it cannot read
 * is reported as a problem and left out.
 */

export type BankLine = {
  /** YYYY-MM-DD */
  date: string;
  description: string;
  /** Pence. Positive is money in, negative is money out. */
  amount: number;
  /** Pence after this line, if the bank gives it. */
  balance: number | null;
  /** 1-based line number in the file, for messages. */
  row: number;
};

export type BankCsv = { lines: BankLine[]; problems: string[]; newestFirst: boolean };

export function splitCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!;
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** UK dates: 13/12/2026, 13-12-26, 2026-12-13, 13 Dec 2026, 13-Dec-26. Returns YYYY-MM-DD or null. */
export function parseUkDate(text: string): string | null {
  const t = text.trim();
  let d: number, m: number, y: number;
  let match = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/))) [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = t.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{2}|\d{4})\b/))) {
    d = Number(match[1]);
    m = MONTHS[match[2]!.toLowerCase()] ?? 0;
    y = Number(match[3]);
  } else return null;
  if (y < 100) y += 2000;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

/** "£1,234.50", "-12.00", "(12.00)", "12.00 DR" → pence. Empty → null. Unreadable → NaN. */
export function parseMoney(text: string): number | null {
  let t = text.trim();
  if (!t) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(t)) {
    sign = -1;
    t = t.slice(1, -1);
  }
  if (/\s*DR$/i.test(t)) {
    sign = -sign;
    t = t.replace(/\s*DR$/i, "");
  }
  t = t.replace(/\s*CR$/i, "").replace(/[£,\s]/g, "");
  if (t.startsWith("-")) {
    sign = -sign;
    t = t.slice(1);
  } else if (t.startsWith("+")) t = t.slice(1);
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
  const [whole, frac = ""] = t.split(".");
  return sign * (Number(whole) * 100 + Number(frac.padEnd(2, "0")));
}

function findColumn(header: string[], patterns: RegExp[], skip: number[] = []) {
  for (const p of patterns) {
    const i = header.findIndex((h, idx) => !skip.includes(idx) && p.test(h));
    if (i >= 0) return i;
  }
  return -1;
}

export function readBankCsv(text: string): BankCsv {
  const rows = splitCsv(text);
  const problems: string[] = [];
  const headerAt = rows.slice(0, 15).findIndex((r) => r.some((c) => /date/i.test(c)));
  if (headerAt < 0) return { lines: [], problems: ["No column called Date was found. Download the statement as CSV from your bank."], newestFirst: false };
  const header = rows[headerAt]!.map((h) => h.toLowerCase());

  const date = findColumn(header, [/^(transaction )?date$/, /date/]);
  const inCol = findColumn(header, [/paid in/, /money in/, /^credit/, /credit amount/, /^in$/, /deposit/]);
  const outCol = findColumn(header, [/paid out/, /money out/, /^debit/, /debit amount/, /^out$/, /withdraw/]);
  const amount = inCol < 0 || outCol < 0 ? findColumn(header, [/^amount/, /amount/, /^value$/]) : -1;
  const balance = findColumn(header, [/balance/]);
  const description = findColumn(
    header,
    [/^description$/, /description/, /details/, /narrative/, /^name$/, /payee/, /reference/, /memo/, /^transaction$/, /type/],
    [date, inCol, outCol, amount, balance],
  );

  if (amount < 0 && (inCol < 0 || outCol < 0)) {
    return { lines: [], problems: ["No Amount column, or Paid in and Paid out columns, was found."], newestFirst: false };
  }

  const lines: BankLine[] = [];
  rows.slice(headerAt + 1).forEach((r, i) => {
    const row = headerAt + i + 2;
    const when = parseUkDate(r[date] ?? "");
    if (!when) {
      problems.push(`Line ${row}: the date "${(r[date] ?? "").slice(0, 20)}" could not be read, so the line was left out.`);
      return;
    }
    let pence: number | null;
    if (amount >= 0) pence = parseMoney(r[amount] ?? "");
    else {
      const a = parseMoney(r[inCol] ?? "");
      const b = parseMoney(r[outCol] ?? "");
      pence = a === null && b === null ? null : Number.isNaN(a) || Number.isNaN(b) ? NaN : (a ?? 0) - Math.abs(b ?? 0);
    }
    if (pence === null || Number.isNaN(pence)) {
      problems.push(`Line ${row}: the amount could not be read, so the line was left out.`);
      return;
    }
    if (pence === 0) return;
    const bal = balance >= 0 ? parseMoney(r[balance] ?? "") : null;
    lines.push({
      date: when,
      description: (description >= 0 ? (r[description] ?? "") : "").replace(/\s+/g, " ").slice(0, 140) || "Bank transaction",
      amount: pence,
      balance: bal === null || Number.isNaN(bal) ? null : bal,
      row,
    });
  });

  const newestFirst = lines.length > 1 && lines[0]!.date > lines[lines.length - 1]!.date;
  return { lines, problems, newestFirst };
}

/** How many lines follow on from the balance before them, oldest first. */
function followsOn(lines: BankLine[]) {
  return lines.filter((l, i) => i > 0 && l.balance !== null && lines[i - 1]!.balance !== null && lines[i - 1]!.balance! + l.amount === l.balance).length;
}

/** Oldest to newest by date; lines on the same day keep the bank's own order. */
export function oldestFirst(csv: BankCsv): BankLine[] {
  const down = [...csv.lines];
  const up = [...csv.lines].reverse();
  const oneDay = down.every((l) => l.date === down[0]!.date);
  // When every line has the same date, only the balances can tell which way the list runs.
  const reversed = oneDay ? followsOn(up) > followsOn(down) : csv.newestFirst;
  return (reversed ? up : down)
    .map((l, i) => ({ l, i }))
    .sort((a, b) => (a.l.date < b.l.date ? -1 : a.l.date > b.l.date ? 1 : a.i - b.i))
    .map((x) => x.l);
}

/**
 * The bank's balance after the newest line, and before the oldest line, when the file has balances.
 * Many banks print the balance only on the last line of each day, so any line with a balance is enough:
 * the amounts between it and the start or end are counted back or forward.
 */
export function balancesOf(csv: BankCsv) {
  if (!csv.lines.length) return { closing: null, opening: null, firstDate: null, lastDate: null };
  const lines = oldestFirst(csv);
  const sum = (part: BankLine[]) => part.reduce((total, l) => total + l.amount, 0);
  const first = lines.findIndex((l) => l.balance !== null);
  const last = lines.findLastIndex((l) => l.balance !== null);
  return {
    opening: first < 0 ? null : lines[first]!.balance! - sum(lines.slice(0, first + 1)),
    closing: last < 0 ? null : lines[last]!.balance! + sum(lines.slice(last + 1)),
    firstDate: lines[0]!.date,
    lastDate: lines[lines.length - 1]!.date,
  };
}
