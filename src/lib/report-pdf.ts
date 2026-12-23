import "server-only";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { formatPounds } from "@/lib/groups";
import type { Report } from "@/lib/report";
import { formatDay } from "@/i18n/format";
import type { Lang } from "@/i18n/format";
import type { T } from "@/i18n/server";

const NAVY = rgb(0.043, 0.122, 0.302);
const BLUE = rgb(0.114, 0.306, 0.847);
const PALE = rgb(0.93, 0.95, 0.99);
const GREY = rgb(0.35, 0.39, 0.47);
const GREEN = rgb(0.02, 0.4, 0.29);
const RED = rgb(0.72, 0.17, 0.1);
const LINE = rgb(0.86, 0.88, 0.93);

const WIDTH = 595.28; // A4
const HEIGHT = 841.89;
const EDGE = 48;
const RIGHT = WIDTH - EDGE;

/** The PDF's built-in font has Latin letters only (Somali and English). Anything else becomes "?" instead of stopping the report. */
function plain(font: PDFFont, text: string) {
  const known = new Set(font.getCharacterSet());
  return [...text.replace(/\u2212/g, "-").replace(/\s+/g, " ").normalize("NFC")]
    .map((ch) => (known.has(ch.codePointAt(0)!) ? ch : "?"))
    .join("");
}

export async function reportPdf(report: Report, groupName: string, t: T & { lang: Lang }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const day = (d: Date) => formatDay(d, t.lang, { tz: "UTC" });
  const money = (p: number) => (p < 0 ? `-${formatPounds(-p)}` : formatPounds(p));
  const plus = (p: number) => (p > 0 ? `+${money(p)}` : money(p));

  let page = pdf.addPage([WIDTH, HEIGHT]);
  let y = HEIGHT - EDGE;
  type Style = { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb> };

  const write = (text: string, x: number, at: number, { font = regular, size = 11, color = NAVY }: Style = {}) =>
    page.drawText(plain(font, text), { x, y: at, font, size, color });
  const writeRight = (text: string, at: number, style: Style = {}) => {
    const { font = regular, size = 11 } = style;
    write(text, RIGHT - font.widthOfTextAtSize(plain(font, text), size), at, style);
  };
  const wrap = (text: string, width: number, { font = regular, size = 11 }: Style = {}) => {
    const lines: string[] = [];
    let line = "";
    for (const whole of plain(font, text).split(" ")) {
      // A single word longer than the line is cut into pieces that fit.
      let word = whole;
      while (font.widthOfTextAtSize(word, size) > width) {
        let n = word.length - 1;
        while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
        if (line) lines.push(line);
        line = "";
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  const room = (needed: number) => {
    if (y - needed > EDGE + 24) return;
    page = pdf.addPage([WIDTH, HEIGHT]);
    y = HEIGHT - EDGE;
  };
  const paragraph = (text: string, style: Style = {}) => {
    const size = style.size ?? 11;
    for (const line of wrap(text, RIGHT - EDGE, style)) {
      room(size + 5);
      y -= size;
      write(line, EDGE, y, style);
      y -= 5;
    }
  };

  // Heading
  paragraph("Qaaraan Pay", { font: bold, size: 11, color: BLUE });
  y -= 6;
  paragraph(groupName, { font: bold, size: 22 });
  paragraph(t("report.heading", { from: day(report.from), to: day(report.to) }), { size: 13, color: GREY });
  y -= 10;

  // Summary
  const rows: [string, string, ReturnType<typeof rgb>][] = [
    [t("stmt.start"), report.opening === null ? "-" : money(report.opening), NAVY],
    [`${t("money.in")} (${t("report.payments", { n: report.countIn })})`, money(report.totalIn), GREEN],
    [`${t("money.out")} (${t("report.payments", { n: report.countOut })})`, money(report.totalOut), RED],
    [t("money.difference"), plus(report.totalIn - report.totalOut), report.totalIn >= report.totalOut ? GREEN : RED],
    [t("stmt.end"), report.closing === null ? "-" : money(report.closing), NAVY],
  ];
  const box = rows.length * 24 + 16;
  page.drawRectangle({ x: EDGE, y: y - box, width: RIGHT - EDGE, height: box, color: PALE });
  y -= 8;
  for (const [label, value, color] of rows) {
    y -= 17;
    write(label, EDGE + 14, y, { size: 12 });
    const size = 13;
    write(value, RIGHT - 14 - bold.widthOfTextAtSize(plain(bold, value), size), y, { font: bold, size, color });
    y -= 7;
  }
  y -= 18;
  if (report.differs) {
    paragraph(t("report.differs"), { color: RED });
    y -= 8;
  }

  // What the money was used for
  paragraph(t("report.used"), { font: bold, size: 16 });
  y -= 4;
  if (!report.spending.length) paragraph(t("report.noSpending"), { color: GREY });
  for (const group of report.spending) {
    room(56);
    y -= 18;
    write(t(`spend.${group.kind}`), EDGE, y, { font: bold, size: 12 });
    writeRight(money(group.total), y, { font: bold, size: 12, color: RED });
    y -= 6;
    page.drawLine({ start: { x: EDGE, y }, end: { x: RIGHT, y }, thickness: 1, color: LINE });
    for (const spent of group.lines) {
      const lines = wrap(spent.description, 270, { size: 10 });
      room(lines.length * 13 + 6);
      y -= 14;
      write(day(spent.date), EDGE, y, { size: 10, color: GREY });
      writeRight(money(spent.amount), y, { size: 10 });
      lines.forEach((line, i) => {
        if (i) y -= 13;
        write(line, EDGE + 120, y, { size: 10 });
      });
      y -= 3;
    }
    y -= 6;
  }
  y -= 10;
  if (report.spending.length) paragraph(t("report.groupsNote"), { size: 9, color: GREY });

  // Page numbers, once the number of pages is known
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    page = p;
    write(t("report.made", { date: formatDay(new Date(), t.lang) }), EDGE, 30, { size: 9, color: GREY });
    writeRight(`${i + 1} / ${pages.length}`, 30, { size: 9, color: GREY });
  });
  pdf.setTitle(plain(regular, `${groupName}: ${day(report.from)} - ${day(report.to)}`));
  pdf.setLanguage(t.lang === "so" ? "so" : "en-GB");
  return pdf.save();
}
