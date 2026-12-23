// Copies the PDF and photo reading tools into public/reader, so the browser loads them from this
// site and a bank statement is read on the person's own device. Runs on install and on build.
import { cpSync, mkdirSync } from "node:fs";

const to = "public/reader";
mkdirSync(to, { recursive: true });
const copy = (from, name) => cpSync(`node_modules/${from}`, `${to}/${name}`);

copy("pdfjs-dist/legacy/build/pdf.worker.min.mjs", "pdf.worker.min.mjs");
cpSync("node_modules/pdfjs-dist/standard_fonts", `${to}/standard_fonts`, { recursive: true });
copy("tesseract.js/dist/worker.min.js", "worker.min.js");
for (const kind of ["lstm", "simd-lstm", "relaxedsimd-lstm"]) copy(`tesseract.js-core/tesseract-core-${kind}.wasm.js`, `tesseract-core-${kind}.wasm.js`);
copy("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz");
