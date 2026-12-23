import { parseMoney, parseUkDate } from "@/lib/bank-csv";

/**
 * Turns the words on a PDF page or a photo of a bank statement into bank lines. Plain rules, no AI.
 * It works from where each word sits on the page. Whatever it reads is shown to the odayga to check
 * before it is saved, and compared with the bank's own running balance where there is one.
 */

/** One word and where it is. y grows down the page. */
export type Word = { text: string; x0: number; x1: number; y: number; h: number; /** Its decimal point was put back, so it needs checking. */ mended?: boolean };

export type DraftLine = {
  /** YYYY-MM-DD */
  date: string;
  description: string;
  /** Pence. Positive is money in, negative is money out. */
  amount: number;
  /** Pence after this line, if the bank shows it. */
  balance: number | null;
  /** The page does not say whether this went in or out, so the direction needs checking. */
  unsure: boolean;
};

/** Lines are oldest first. opening is the balance before the first line, closing the balance after the last. */
export type Draft = { lines: DraftLine[]; opening: number | null; closing: number | null };

type Column = "in" | "out" | "balance" | "amount";
type Row = { words: Word[]; y: number; h: number; page: number };

const middle = (w: Word) => (w.x0 + w.x1) / 2;

function rowsOf(pages: Word[][]): Row[] {
  const rows: Row[] = [];
  pages.forEach((words, page) => {
    const mine: Row[] = [];
    for (const w of [...words].filter((x) => x.text.trim()).sort((a, b) => a.y - b.y)) {
      const row = mine[mine.length - 1];
      if (row && Math.abs(row.y - w.y) <= Math.max(row.h, w.h) * 0.5) {
        row.words.push(w);
        row.y += (w.y - row.y) / row.words.length;
        row.h = Math.max(row.h, w.h);
      } else mine.push({ words: [w], y: w.y, h: w.h, page });
    }
    mine.forEach((r) => r.words.sort((a, b) => a.x0 - b.x0));
    rows.push(...mine);
  });
  return rows;
}

/** Amounts always have two decimals here, so dates, card numbers and references are not taken for money. */
function moneyOf(text: string): { pence: number; signed: boolean } | null {
  let t = text.replace(/[−–—]/g, "-").replace(/^[|]|[|]$/g, "");
  // A photo can turn "1,234.50" into "1.234,50" or "1.234.50": the last mark before two digits is the point.
  t = t.replace(/[.,](\d{2})(?=\D*$)/, "#$1").replace(/(\d)[.,](?=\d{3})/g, "$1").replace("#", ".");
  if (!/^[-+(]?[-+]?£?[-+]?\d+\.\d{2}\)?-?(CR|DR|OD|D)?$/i.test(t)) return null;
  t = t.replace(/(OD|DR|D)$/i, "DR").replace(/^(.*\d)-$/, "-$1").replace(/^£([-+])/, "$1£");
  const pence = parseMoney(t);
  if (pence === null || Number.isNaN(pence)) return null;
  return { pence, signed: /[-+()]|DR|CR/i.test(t) };
}

/** Joins a lone "-", "+" or "£" to the number after it, and "CR" or "DR" to the number before it. */
function joinMarks(words: Word[]): Word[] {
  const out: Word[] = [];
  for (const w of words) {
    const last = out[out.length - 1];
    if (last && /^([-+−–]?£?|£[-+−–]?)$/.test(last.text) && /^[-+−–£\d]/.test(w.text)) out[out.length - 1] = { ...w, text: last.text + w.text, x0: last.x0 };
    else if (last && /^(CR|DR|OD)$/i.test(w.text) && moneyOf(last.text)) out[out.length - 1] = { ...last, text: last.text + w.text, x1: w.x1 };
    else out.push(w);
  }
  return out;
}

const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const WEEKDAY = /^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|sday|nesday|rsday|urday)?,?$/i;
const FULL_WORDS = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?[ -]?(${MONTH}),?[ -]?'?(\\d{4}|\\d{2})$`, "i");
const SHORT_WORDS = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?[ -]?(${MONTH}),?$`, "i");

const DAY_MS = 86_400_000;

/** A date written in full, or null. */
function fullDate(text: string): string | null {
  const m = text.match(FULL_WORDS);
  if (m) return parseUkDate(`${m[1]} ${m[2]!.slice(0, 3)} ${m[3]}`);
  return /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.-]\d{1,2}[/.-](\d{2}|\d{4}))$/.test(text) ? parseUkDate(text) : null;
}

/** Many banks print "14 Apr" with no year. The year is the latest one that is not after the newest full date. */
function shortDate(text: string, latest: string): string | null {
  const m = text.match(SHORT_WORDS);
  if (!m) return null;
  const year = Number(latest.slice(0, 4));
  for (const y of [year, year - 1]) {
    const date = parseUkDate(`${m[1]} ${m[2]!.slice(0, 3)} ${y}`);
    if (date && date <= latest) return date;
  }
  return null;
}

function newestDate(rows: Row[], today: string): string {
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
  let newest = "";
  for (const { words } of rows) {
    words.forEach((_, i) => {
      for (const n of [3, 2, 1]) {
        const date = i + n <= words.length ? fullDate(words.slice(i, i + n).map((w) => w.text).join(" ")) : null;
        if (date) {
          if (date > newest && date <= limit) newest = date;
          break;
        }
      }
    });
  }
  return newest || limit;
}

/** The date a row starts with, and how many words it takes. */
function dateAtStart(words: Word[], latest: string): { date: string; used: number } | null {
  for (let skip = 0; skip <= 1; skip++) {
    if (skip && !WEEKDAY.test(words[0]?.text ?? "")) break;
    for (const n of [3, 2, 1]) {
      if (skip + n > words.length) continue;
      const text = words.slice(skip, skip + n).map((w) => w.text).join(" ");
      const date = fullDate(text) ?? shortDate(text, latest);
      if (date) return { date, used: skip + n };
    }
  }
  return null;
}

const HEADINGS: [Column, RegExp][] = [
  ["in", /\b(paid in|money in|credits?|receipts?|deposits?|in)\b/],
  ["out", /\b(paid out|money out|debits?|withdrawn|withdrawals?|payments|out)\b/],
  ["balance", /\bbalance\b/],
  ["amount", /\b(amount|value)\b/],
];

/** Some banks print their titles with wide gaps: "P a i d o u t". This puts the letters back together. */
function closeUp(text: string) {
  const parts = text.split(" ");
  if (parts.length < 4 || parts.filter((p) => p.length === 1).length < parts.length * 0.8) return text;
  return parts.join("").replace(/(paid|money)(in|out)/i, "$1 $2").replace(/^£/, "£ ");
}

/** Where each money column is, if this row is the table's heading. */
function headingOf(row: Row): Partial<Record<Column, Word>> | null {
  if (row.words.some((w) => moneyOf(w.text))) return null;
  // Words close together are one heading: "Paid in", "Money out (£)".
  const cells: Word[] = [];
  for (const w of row.words) {
    const last = cells[cells.length - 1];
    if (last && w.x0 - last.x1 < row.h * 0.8) cells[cells.length - 1] = { ...last, text: `${last.text} ${w.text}`, x1: w.x1 };
    else cells.push(w);
  }
  cells.forEach((c, i) => (cells[i] = { ...c, text: closeUp(c.text) }));
  const found: Partial<Record<Column, Word>> = {};
  for (const cell of cells) {
    const text = cell.text.toLowerCase();
    if (/date|description|details|type/.test(text)) continue;
    const kind = HEADINGS.find(([k, p]) => !found[k] && p.test(text))?.[0];
    if (kind && text.length < 26) found[kind] = cell;
  }
  const hasMoney = (found.in && found.out) || found.amount;
  const named = cells.some((c) => /\b(date|description|transaction|type)\b|details/i.test(c.text));
  return (hasMoney && (named || found.balance)) || (found.balance && named && (found.in || found.out)) ? found : null;
}

function columnOf(w: Word, columns: Partial<Record<Column, Word>>): Column {
  let best: Column = "amount";
  let nearest = Infinity;
  for (const [kind, head] of Object.entries(columns) as [Column, Word][]) {
    // Amounts line up with the heading's left edge, middle or right edge, depending on the bank.
    const away = Math.min(Math.abs(w.x1 - head.x1), Math.abs(middle(w) - middle(head)), Math.abs(w.x0 - head.x0));
    if (away < nearest) [best, nearest] = [kind, away];
  }
  return best;
}

const OPENING = /brought forward|opening balance|start(ing)? balance|previous balance|balance b\/?f(wd)?\b/i;
const CLOSING = /carried forward|closing balance|end(ing)? balance|balance c\/?f(wd)?\b|balance at end/i;
const NOT_A_PAYMENT = /^(sub ?)?totals?\b|^(total )?(paid|money|payments?) (in|out)\b|overdraft limit|^page \d|available balance|current balance|^balance\b/i;

/**
 * A photo can lose the small point in an amount: "192.20" is read as "19220", and "2,848.45" as "2.84845".
 * In a column where other amounts end, such a number is an amount, and its last two digits are the pence.
 * There, letters that look like digits are read as digits too: "$4.20" is 84.20, or £4.20 when `dollar` is "£".
 */
const LOOKS_LIKE: Record<string, string> = { O: "0", o: "0", Q: "0", D: "0", l: "1", I: "1", i: "1", "|": "1", Z: "2", z: "2", S: "5", s: "5", B: "8" };

function mendAmounts(rows: Row[], dollar: "8" | "£"): Row[] {
  const ends = rows.flatMap((r) => r.words.filter((w) => moneyOf(w.text)).map((w) => ({ page: r.page, x1: w.x1 })));
  // The end of a money column's title counts as well, for a column with only one or two amounts.
  for (const r of rows) for (const head of Object.values(headingOf(r) ?? {})) ends.push({ page: r.page, x1: head.x1 }, { page: r.page, x1: head.x1 });
  return rows.map((row) => ({
    ...row,
    words: row.words.map((w) => {
      if (moneyOf(w.text) || !/^[£$]?[\dOoQDlIi|ZzSsB$][\dOoQDlIi|ZzSsB$.,]*$/.test(w.text) || !/\d/.test(w.text)) return w;
      const digits = w.text.replace(/\$/g, dollar).replace(/[A-Za-z|]/g, (c) => LOOKS_LIKE[c] ?? c).replace(/\D/g, "");
      const lined = ends.filter((e) => e.page === row.page && Math.abs(e.x1 - w.x1) <= row.h * 0.6).length >= 2;
      if (!lined || digits.length < 3 || digits.length > 9) return w;
      return { ...w, text: `${digits.slice(0, -2)}.${digits.slice(-2)}`, mended: true };
    }),
  }));
}

export function readBankWords(pages: Word[][], today: string): Draft {
  const first = readRows(pages, today, "8");
  // A photo's "$" can be an 8 or a £. The bank's own balance shows which one it was.
  return pages.some((p) => p.some((w) => w.text.includes("$"))) ? bestOf([first, readRows(pages, today, "£")]) : first;
}

function readRows(pages: Word[][], today: string, dollar: "8" | "£"): Draft {
  const rows = mendAmounts(rowsOf(pages).map((r) => ({ ...r, words: joinMarks(r.words) })), dollar);
  const latest = newestDate(rows, today);
  const headings = rows.map(headingOf);
  const hasTable = headings.some(Boolean);

  // Some banks put the amount on the last row of a payment, others on the first.
  const amountLast = rows.some((r, i) => {
    const d = dateAtStart(r.words, latest);
    const next = rows[i + 1];
    const money = (x: Row) => x.words.some((w) => moneyOf(w.text));
    return !!d && r.words.length > d.used && !money(r) && !!next && next.page === r.page && money(next) && !dateAtStart(next.words, latest) && hasTable;
  });

  const lines: DraftLine[] = [];
  let columns: Partial<Record<Column, Word>> | null = null;
  let date: string | null = null;
  let opening: number | null = null;
  let closing: number | null = null;
  let pending: string[] = [];
  let lastRow: Row | null = null;

  rows.forEach((row, i) => {
    if (headings[i]) {
      columns = headings[i]!;
      pending = [];
      lastRow = null;
      return;
    }
    const start = dateAtStart(row.words, latest);
    const rest = start ? row.words.slice(start.used) : row.words;
    const money = rest.flatMap((w) => {
      const m = moneyOf(w.text);
      return m ? [{ ...m, word: w }] : [];
    });
    const text = rest.filter((w) => !moneyOf(w.text)).map((w) => w.text).join(" ").replace(/\s+/g, " ").trim();
    const last = money[money.length - 1];

    if (last && OPENING.test(text)) {
      if (opening === null && !lines.length) opening = last.pence;
      if (start) date = start.date;
      return;
    }
    if (last && CLOSING.test(text)) {
      closing = last.pence;
      return;
    }
    if (hasTable && !columns) return;
    if (start) {
      date = start.date;
      pending = [];
    }
    if (last && NOT_A_PAYMENT.test(text)) return;

    if (!last) {
      if (!text || !date) return;
      const close = lastRow && lastRow.page === row.page && row.y - lastRow.y < Math.max(row.h, lastRow.h) * 2.2;
      if (start || (amountLast && close)) {
        pending.push(text);
        lastRow = row;
      } else if (close && lines.length) {
        const line = lines[lines.length - 1]!;
        line.description = `${line.description} ${text}`.trim();
        lastRow = row;
      }
      return;
    }
    if (!date) return;

    let amount: number | null = null;
    let unsure = false;
    let balance: number | null = null;
    if (columns) {
      for (const m of money) {
        const kind = columnOf(m.word, columns);
        if (kind === "balance") balance = m.pence;
        else if (kind === "in" && m.pence !== 0) amount = Math.abs(m.pence);
        else if (kind === "out" && m.pence !== 0) amount = -Math.abs(m.pence);
        else if (kind === "amount") {
          amount = m.pence;
          unsure = !m.signed;
        }
      }
    } else {
      const first = money[0]!;
      amount = first.pence;
      unsure = !first.signed;
      if (money.length > 1) balance = last.pence;
    }
    if (money.some((m) => m.word.mended)) unsure = true;
    if (amount === null || amount === 0) {
      // A balance on its own row belongs to the payment above it.
      if (balance !== null && lines.length && lines[lines.length - 1]!.balance === null) lines[lines.length - 1]!.balance = balance;
      return;
    }
    lines.push({ date, description: [...pending, text].filter(Boolean).join(" "), amount, balance, unsure });
    pending = [];
    lastRow = row;
  });

  const tidy = lines.map((l) => ({ ...l, description: l.description.replace(/\s+/g, " ").trim().slice(0, 140) || "Bank transaction" }));
  return settle(tidy, opening, closing);
}

/** Puts the lines oldest first and uses the running balance to decide in or out where the page did not say. */
function settle(lines: DraftLine[], opening: number | null, closing: number | null): Draft {
  if (!lines.length) return { lines, opening, closing };
  const down = signs(lines, opening);
  const up = signs([...lines].reverse(), opening);
  const first = lines[0]!.date;
  const end = lines[lines.length - 1]!.date;
  const best = first !== end ? (first > end ? up : down) : up.good > down.good ? up : down;
  return { lines: best.lines, opening, closing };
}

function signs(input: DraftLine[], opening: number | null) {
  // Several photos may be chosen in any order, so the days are put in order too.
  const lines = input.map((l) => ({ ...l })).sort((a, b) => a.date.localeCompare(b.date));
  let before = opening;
  let from = 0;
  let good = 0;
  lines.forEach((l, i) => {
    if (l.balance === null) return;
    if (before !== null) {
      const group = lines.slice(from, i + 1);
      const change = l.balance - before;
      const total = group.reduce((s, x) => s + x.amount, 0);
      if (total === change) {
        good++;
        group.forEach((x) => (x.unsure = false));
      } else if (group.length === 1 && l.unsure && l.amount === -change) {
        good++;
        l.amount = change;
        l.unsure = false;
      }
    }
    before = l.balance;
    from = i + 1;
  });
  return { lines, good };
}

export type Check = {
  /** The bank's balances were there to compare with, and every one of them agrees. */
  agrees: boolean;
  /** There was at least one balance to compare with. */
  compared: boolean;
  /** Which lines sit between two balances that do not add up. */
  wrong: boolean[];
};

/** Compares the lines with the bank's running balance, start and end. Runs again after every change. */
export function checkDraft({ lines, opening, closing }: Draft): Check {
  const wrong = lines.map(() => false);
  let compared = false;
  let before = opening;
  let from = 0;
  const compare = (upTo: number, balance: number) => {
    if (before !== null) {
      compared = true;
      const total = lines.slice(from, upTo).reduce((s, l) => s + l.amount, 0);
      if (before + total !== balance) for (let i = Math.min(from, upTo - 1); i < upTo; i++) if (i >= 0) wrong[i] = true;
    }
    before = balance;
    from = upTo;
  };
  lines.forEach((l, i) => {
    if (l.balance !== null) compare(i + 1, l.balance);
  });
  if (closing !== null) compare(lines.length, closing);
  return { agrees: compared && !wrong.includes(true), compared, wrong };
}

const pounds = (p: number | null) => (p === null ? "" : (p / 100).toFixed(2));

/** The checked lines as the CSV the server already knows how to read. */
export function draftToCsv({ lines, opening, closing }: Draft): string {
  const rows = lines.map((l, i) => {
    let balance = l.balance;
    if (balance === null && i === lines.length - 1) balance = closing;
    if (balance === null && i === 0 && opening !== null) balance = opening + l.amount;
    return [l.date, `"${l.description.replace(/"/g, '""')}"`, pounds(l.amount), pounds(balance)].join(",");
  });
  return ["Date,Description,Amount,Balance", ...rows].join("\n");
}

type Step = { to: number; date: string; lines: DraftLine[] };

/** The stretches of a reading between one bank balance and the next, and whether each adds up. */
function stretches({ lines, opening, closing }: Draft) {
  const out: { from: number | null; to: number | null; lines: DraftLine[]; good: boolean }[] = [];
  let from = opening;
  let group: DraftLine[] = [];
  const end = (to: number | null) => {
    if (group.length || (from !== null && to !== null && from !== to)) {
      out.push({ from, to, lines: group, good: from !== null && to !== null && from + group.reduce((s, l) => s + l.amount, 0) === to });
    }
    from = to;
    group = [];
  };
  for (const l of lines) {
    group.push(l);
    if (l.balance !== null) end(l.balance);
  }
  if (closing !== null || group.length) end(closing);
  return out;
}

/**
 * A photo is read several times, cleaned in different ways, and each reading can miss something different.
 * This keeps the best reading, and where its lines do not add up between two of the bank's balances, it uses
 * lines from another reading that do. Nothing is made up: every line was read, and the sums must match.
 */
export function bestOf(drafts: Draft[]): Draft {
  const marks = (d: Draft) => {
    const c = checkDraft(d);
    const parts = stretches(d);
    return (c.agrees ? 1000 : 0) + parts.filter((p) => p.good).length * 3 - parts.filter((p) => !p.good).length + d.lines.length / 100;
  };
  const best = drafts.reduce((a, b) => (marks(b) > marks(a) ? b : a));
  if (checkDraft(best).agrees) return best;

  const next = new Map<number, Step[]>();
  for (const d of drafts) {
    for (const p of stretches(d)) {
      if (!p.good || !p.lines.length) continue;
      const known = next.get(p.from!) ?? [];
      if (!known.some((s) => s.to === p.to && s.date === p.lines[0]!.date)) next.set(p.from!, [...known, { to: p.to!, date: p.lines[0]!.date, lines: p.lines }]);
    }
  }
  const route = (from: number, to: number, notBefore: string, notAfter: string): DraftLine[] | null => {
    let ways: { at: number; date: string; lines: DraftLine[] }[] = [{ at: from, date: notBefore, lines: [] }];
    const seen = new Set<string>();
    for (let step = 0; step < 200 && ways.length; step++) {
      const further: typeof ways = [];
      for (const way of ways) {
        for (const s of next.get(way.at) ?? []) {
          const last = s.lines[s.lines.length - 1]!.date;
          const key = `${s.to} ${last}`;
          if (s.date < way.date || last > notAfter || seen.has(key)) continue;
          seen.add(key);
          const lines = [...way.lines, ...s.lines];
          if (s.to === to) return lines;
          further.push({ at: s.to, date: last, lines });
        }
      }
      ways = further;
    }
    return null;
  };

  const opening = best.opening ?? drafts.find((d) => d.opening !== null)?.opening ?? null;
  const closings = drafts.map((d) => d.closing).filter((c) => c !== null);
  if (opening !== null) {
    for (const closing of new Set(closings)) {
      const lines = route(opening, closing, "", "9999");
      if (lines) return { lines, opening, closing };
    }
  }

  const parts = stretches({ ...best, opening });
  const lines: DraftLine[] = [];
  let i = 0;
  while (i < parts.length) {
    const p = parts[i]!;
    let used = 1;
    let put = p.lines;
    if (!p.good && p.from !== null) {
      // A wrongly read balance spoils the stretch before and after it, so later ends are tried too.
      for (let j = i; j < Math.min(parts.length, i + 6); j++) {
        const end = parts[j]!;
        if (end.to === null) continue;
        const after = parts.slice(j + 1).find((x) => x.lines.length)?.lines[0]?.date ?? "9999";
        const found = route(p.from, end.to, lines[lines.length - 1]?.date ?? "", after);
        if (found) {
          put = found;
          used = j - i + 1;
          break;
        }
      }
    }
    lines.push(...put);
    i += used;
  }
  return { lines, opening, closing: best.closing };
}
