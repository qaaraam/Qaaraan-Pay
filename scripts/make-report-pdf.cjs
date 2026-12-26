// Turns a report's HTML into an A4 PDF (the same way the reports in docs/reports were made).
// Usage: node scripts/make-report-pdf.cjs docs/reports/<date>/html/<name>.html docs/reports/<date>/<name>.pdf
// Needs Playwright with Chromium (preinstalled in Claude's cloud sessions; elsewhere: npm i -g playwright).
const path = require("node:path");
const { chromium } = require("playwright");

const [src, out] = process.argv.slice(2);
if (!src || !out) {
  console.error("Usage: node scripts/make-report-pdf.cjs <input.html> <output.pdf>");
  process.exit(1);
}
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("file://" + path.resolve(src));
  await page.pdf({ path: out, format: "A4", printBackground: true, margin: { top: "16mm", bottom: "16mm", left: "15mm", right: "15mm" } });
  await browser.close();
  console.log("Made", out);
})();
