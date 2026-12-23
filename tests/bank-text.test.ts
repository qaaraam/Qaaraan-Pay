import { describe, expect, it } from "vitest";
import { balancesOf, readBankCsv } from "@/lib/bank-csv";
import { bestOf, checkDraft, draftToCsv, readBankWords, type Word } from "@/lib/bank-text";

const TODAY = "2026-12-23";
/** Lays text out like a page: each string is a row and each character is 6 wide. */
const page = (rows: string[]): Word[] =>
  rows.flatMap((row, i) => [...row.matchAll(/\S+/g)].map((m) => ({ text: m[0], x0: m.index * 6, x1: (m.index + m[0].length) * 6, y: 20 + i * 14, h: 10 })));
const short = (d: ReturnType<typeof readBankWords>) => d.lines.map((l) => [l.date, l.description, l.amount, l.balance]);

describe("reading PDF and photo statements", () => {
  // Made-up payments in the layout of a real bank: wide-spaced titles, and the amount on a payment's last row.
  const spaced = (mend: (row: string) => string = (r) => r) =>
    page(
      [
        "D a t e      P a y m e n t  d e t a i l s      £ P a i d o u t     £ P a i d i n     £ B a l a n c e",
        "02 Jun 26    BALANCE BROUGHT FORWARD                                                      1,000.00",
        "03 Jun 26    DD  GAS CO                                 31.15",
        "             CR  CLIENT",
        "                 Flat B                                                  870.20           1,839.05",
        "14 Jun 26    SO  002 CLIENT ST",
        "                 0315                                  154.30",
        "             BP  A SCHOOL                              600.00                             1,084.75",
        "22 Jun 26    DD  PHONE PLAN                              6.45                             1,078.30",
        "             BALANCE CARRIED FORWARD                                                      1,078.30",
      ].map(mend),
    );
  const right = [
    ["2026-06-03", "DD GAS CO", -3115, null],
    ["2026-06-03", "CR CLIENT Flat B", 87020, 183905],
    ["2026-06-14", "SO 002 CLIENT ST 0315", -15430, null],
    ["2026-06-14", "BP A SCHOOL", -60000, 108475],
    ["2026-06-22", "DD PHONE PLAN", -645, 107830],
  ];

  it("reads column titles printed with wide gaps between the letters", () => {
    const d = readBankWords([spaced()], TODAY);
    expect(short(d)).toEqual(right);
    expect(checkDraft(d)).toMatchObject({ agrees: true, compared: true });
  });

  it("reads letters that look like digits, and lets the balance decide what a $ was", () => {
    const eight = (r: string) => r.replace("870.20", "$70.2O");
    expect(short(readBankWords([spaced(eight)], TODAY))).toEqual(right);
    const pound = (r: string) => r.replace("  6.45", " $6.45");
    expect(short(readBankWords([spaced(pound)], TODAY))).toEqual(right);
  });

  it("puts one good reading together from two that each missed something", () => {
    const a = readBankWords([spaced((r) => r.replace("870.20", "      "))], TODAY);
    const b = readBankWords([spaced((r) => r.replace("600.00", "500.00"))], TODAY);
    expect(checkDraft(a).agrees || checkDraft(b).agrees).toBe(false);
    const both = bestOf([a, b]);
    expect(short(both)).toEqual(right);
    expect(checkDraft(both)).toMatchObject({ agrees: true });
  });

  it("does not invent anything when no reading adds up", () => {
    const a = readBankWords([spaced((r) => r.replace("870.20", "870.00"))], TODAY);
    const b = readBankWords([spaced((r) => r.replace("870.20", "810.20"))], TODAY);
    const both = bestOf([a, b]);
    expect(checkDraft(both).agrees).toBe(false);
    expect([87000, 81020]).toContain(both.lines[1]!.amount);
  });

  it("puts back a decimal point the photo lost, but leaves other numbers alone", () => {
    const lost = (r: string) => r.replace("154.30", " 15430").replace("6.45 ", " 645 ").replace("1,839.05", "1.83905");
    const d = readBankWords([spaced(lost)], TODAY);
    expect(short(d)).toEqual(right);
    expect(checkDraft(d)).toMatchObject({ agrees: true });
  });

  it("reads paid in and paid out columns, with the balance only at the end of each day", () => {
    const d = readBankWords(
      [
        page([
          "Your statement  1 April 2025 to 14 April 2025",
          "Total paid in  150.00",
          "Date        Description               Paid out     Paid in      Balance",
          "01 Apr 25   BALANCE BROUGHT FORWARD                             1,000.00",
          "02 Apr 25   AMINA ALI                              100.00",
          "            RENT HALL                    40.00                  1,060.00",
          "14 Apr 25   MUSA                                    50.00       1,110.00",
          "14 Apr 25   BALANCE CARRIED FORWARD                             1,110.00",
        ]),
      ],
      TODAY,
    );
    expect(short(d)).toEqual([
      ["2025-04-02", "AMINA ALI", 10000, null],
      ["2025-04-02", "RENT HALL", -4000, 106000],
      ["2025-04-14", "MUSA", 5000, 111000],
    ]);
    expect(d).toMatchObject({ opening: 100000, closing: 111000 });
    expect(checkDraft(d)).toMatchObject({ agrees: true, compared: true });
    expect(balancesOf(readBankCsv(draftToCsv(d)))).toMatchObject({ opening: 100000, closing: 111000 });
  });

  it("works out in or out from the balance when the amount has no sign, newest first, no year on the lines", () => {
    const d = readBankWords(
      [
        page([
          "Printed 3 January 2026",
          "Date     Details          Amount    Balance",
          "2 Jan    HALL HIRE         30.00     120.00",
          "31 Dec   AMINA             50.00     150.00",
          "30 Dec   MUSA             100.00     100.00",
        ]),
      ],
      TODAY,
    );
    expect(d.lines.map((l) => [l.date, l.amount, l.unsure])).toEqual([
      ["2025-12-30", 10000, true], // nothing before it to compare with
      ["2025-12-31", 5000, false],
      ["2026-01-02", -3000, false],
    ]);
  });

  it("reads a bank app screenshot with day headings", () => {
    const d = readBankWords([page(["Monday 14 April 2025", "Amina Ali        +£25.00", "Tesco            -£7.50", "13 April 2025", "Musa             +£1,000.00"])], TODAY);
    expect(short(d)).toEqual([
      ["2025-04-13", "Musa", 100000, null],
      ["2025-04-14", "Tesco", -750, null],
      ["2025-04-14", "Amina Ali", 2500, null],
    ]);
    expect(checkDraft(d)).toMatchObject({ agrees: false, compared: false });
  });

  it("joins descriptions over two rows, amount first or last", () => {
    const head = "Date        Description               Money out    Money in     Balance";
    const last = page([head, "02 Apr 2025 FASTER PAYMENT", "            AMINA QP123456                         20.00        120.00", "            CARD", "            TESCO                         5.00                  115.00"]);
    expect(readBankWords([last], TODAY).lines.map((l) => l.description)).toEqual(["FASTER PAYMENT AMINA QP123456", "CARD TESCO"]);
    const first = page([head, "02 Apr 2025 FASTER PAYMENT                         20.00        120.00", "            AMINA QP123456", "03 Apr 2025 TESCO                         5.00                  115.00"]);
    expect(readBankWords([first], TODAY).lines.map((l) => l.description)).toEqual(["FASTER PAYMENT AMINA QP123456", "TESCO"]);
  });

  it("marks the lines that do not add up to the bank's balance", () => {
    const d = readBankWords(
      [page(["Date        Description    Paid out   Paid in   Balance", "02/04/2025  A                         10.00    110.00", "03/04/2025  B                         80.00    140.00", "04/04/2025  C              5.00                135.00"])],
      TODAY,
    );
    expect(checkDraft(d)).toEqual({ agrees: false, compared: true, wrong: [false, true, false] });
  });

  it("finds nothing in a page that is not a statement", () => {
    expect(readBankWords([page(["Dear Hodan", "Thank you for your letter of 2 April 2025."])], TODAY).lines).toEqual([]);
  });
});
