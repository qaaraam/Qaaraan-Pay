import { readBankWords, type Draft, type Word } from "@/lib/bank-text";

/**
 * Reads a PDF or photos of a bank statement in the browser. The file never leaves the person's device:
 * the tools come from this site (public/reader) and only the checked lines are sent to the server.
 */

const TOOLS = "/reader";
const MAX_PAGES = 30;
const MAX_SIDE = 3200;

export class ReadError extends Error {
  constructor(readonly reason: "password" | "pages" | "unreadable") {
    super(reason);
  }
}

type Progress = (page: number, pages: number) => void;
type Scanner = { read: (canvas: HTMLCanvasElement) => Promise<Word[]>; stop: () => Promise<unknown> };

async function startScanner(): Promise<Scanner> {
  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, { workerPath: `${TOOLS}/worker.min.js`, corePath: TOOLS, langPath: TOOLS, workerBlobURL: false });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
  return {
    read: async (canvas) => {
      const { data } = await worker.recognize(canvas, {}, { blocks: true });
      const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
      return lines.flatMap((line) =>
        line.words.map((w) => ({
          text: w.text,
          x0: w.bbox.x0,
          x1: w.bbox.x1,
          // The line's middle and height, so a "-" or a "," does not land on a row of its own.
          y: (line.bbox.y0 + line.bbox.y1) / 2,
          h: line.bbox.y1 - line.bbox.y0,
        })),
      );
    },
    stop: () => worker.terminate(),
  };
}

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return { canvas, context: canvas.getContext("2d")! };
}

async function photoToCanvas(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ReadError("unreadable");
  });
  // Small screenshots read better when made larger; very large photos would run the phone out of memory.
  const side = Math.max(bitmap.width, bitmap.height);
  const scale = Math.min(MAX_SIDE / side, bitmap.width < 1000 ? 3 : bitmap.width < 1500 ? 2 : 1);
  const { canvas, context } = newCanvas(bitmap.width * scale, bitmap.height * scale);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/** Splits a piece of PDF text into words, sharing its width out by letters. */
function wordsOf(text: string, x: number, width: number, y: number, h: number): Word[] {
  const each = width / Math.max(1, text.length);
  return [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], x0: x + m.index * each, x1: x + (m.index + m[0].length) * each, y, h }));
}

/** Reads the files in the order given, as one statement. `today` is YYYY-MM-DD. */
export async function readStatementFiles(files: File[], today: string, onProgress: Progress): Promise<Draft> {
  const pages: Word[][] = [];
  let scanner: Scanner | null = null;
  const scan = async (canvas: HTMLCanvasElement) => {
    scanner ??= await startScanner();
    return scanner.read(canvas);
  };
  try {
    for (const [n, file] of files.entries()) {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      if (!isPdf) {
        onProgress(n + 1, files.length);
        pages.push(await scan(await photoToCanvas(file)));
        continue;
      }
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = `${TOOLS}/pdf.worker.min.mjs`;
      const task = pdfjs.getDocument({ data: await file.arrayBuffer(), standardFontDataUrl: `${TOOLS}/standard_fonts/` });
      try {
        const pdf = await task.promise.catch((error: Error) => {
          throw new ReadError(error?.name === "PasswordException" ? "password" : "unreadable");
        });
        if (pdf.numPages > MAX_PAGES) throw new ReadError("pages");
        for (let i = 1; i <= pdf.numPages; i++) {
          onProgress(i, pdf.numPages);
          const page = await pdf.getPage(i);
          const view = page.getViewport({ scale: 1 });
          const words = (await page.getTextContent()).items.flatMap((item) => {
            if (!("str" in item) || !item.str.trim()) return [];
            const [x, y] = view.convertToViewportPoint(item.transform[4], item.transform[5]);
            const h = item.height || Math.hypot(item.transform[2], item.transform[3]) || 10;
            return wordsOf(item.str, x!, item.width, y! - h / 2, h);
          });
          if (words.length >= 5) {
            pages.push(words);
            continue;
          }
          // No text on the page: it is a scan, so read it like a photo.
          const big = page.getViewport({ scale: Math.min(2.5, MAX_SIDE / Math.max(view.width, view.height)) });
          const { canvas } = newCanvas(big.width, big.height);
          await page.render({ canvas, viewport: big }).promise;
          pages.push(await scan(canvas));
        }
      } finally {
        await task.destroy();
      }
    }
  } finally {
    await (scanner as Scanner | null)?.stop();
  }
  return readBankWords(pages, today);
}
