// Makes the phone app icons from the logo (src/app/icon.svg). Run once after the logo changes:
//   node scripts/make-app-icons.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";

const svg = readFileSync("src/app/icon.svg", "utf8").trim();
// A square version without the rounded corners: phones cut their own shape.
const square = svg.replace('rx="11"', 'rx="0"');
// "Maskable": the logo smaller in the middle, so any shape a phone cuts keeps it whole.
const inner = square.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "").replace(/<rect[^>]*\/>/, "");
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#1d4ed8"/><g transform="translate(6 6) scale(0.7)">${inner}</g></svg>`;

const out = [
  [svg, 192, "public/icons/icon-192.png"],
  [svg, 512, "public/icons/icon-512.png"],
  [maskable, 512, "public/icons/maskable-512.png"],
  [square, 180, "src/app/apple-icon.png"],
];
for (const [src, size, file] of out) {
  await sharp(Buffer.from(src), { density: 1200 }).resize(size, size).png().toFile(file);
  console.log("made", file);
}
