import { bestOf, checkDraft, readBankWords, type Draft, type Word } from "@/lib/bank-text";
import { evenLight, isSideways, quarterTurn, slopes, straighten, toGrey, toRgba, type Grey } from "@/lib/photo-clean";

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

type Drawing = { width: number; height: number; draw: (context: CanvasRenderingContext2D, width: number, height: number) => void };

/** Small screenshots read better when made larger; very large photos would run the phone out of memory. */
function enlarge({ width, height, draw }: Drawing, wanted: number) {
  const scale = Math.min(MAX_SIDE / Math.max(width, height), wanted / Math.min(width, height));
  const { canvas, context } = newCanvas(width * scale, height * scale);
  context.imageSmoothingQuality = "high";
  draw(context, canvas.width, canvas.height);
  return canvas;
}

function greyOf(canvas: HTMLCanvasElement) {
  const { width, height } = canvas;
  return toGrey(canvas.getContext("2d")!.getImageData(0, 0, width, height).data, width, height);
}

function canvasOf(grey: Grey) {
  const { canvas, context } = newCanvas(grey.width, grey.height);
  context.putImageData(new ImageData(toRgba(grey), grey.width, grey.height), 0, 0);
  return canvas;
}

/** Shadows evened out and the lines of text made level. */
function cleaned(canvas: HTMLCanvasElement, turns: number) {
  let grey = evenLight(greyOf(canvas));
  for (let i = 0; i < turns; i++) grey = quarterTurn(grey);
  return canvasOf(straighten(grey, slopes(grey)));
}

/** The same page prepared in different ways. Each way tends to miss something different. */
const WAYS: ((page: Drawing, turns: number) => HTMLCanvasElement)[] = [
  (page, turns) => cleaned(enlarge(page, 2000), turns),
  (page, turns) => (turns ? cleaned(enlarge(page, 1800), turns) : enlarge(page, 2200)),
  (page, turns) => cleaned(enlarge(page, 1500), turns),
  (page, turns) => cleaned(enlarge(page, 2500), turns),
  (page, turns) => cleaned(enlarge(page, 1200), turns),
];

async function openPhoto(file: File): Promise<Drawing & { close: () => void }> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ReadError("unreadable");
  });
  return { width: bitmap.width, height: bitmap.height, draw: (c, w, h) => c.drawImage(bitmap, 0, 0, w, h), close: () => bitmap.close() };
}

/** Splits a piece of PDF text into words, sharing its width out by letters. */
function wordsOf(text: string, x: number, width: number, y: number, h: number): Word[] {
  const each = width / Math.max(1, text.length);
  return [...text.matchAll(/\S+/g)].map((m) => ({ text: m[0], x0: x + m.index * each, x1: x + (m.index + m[0].length) * each, y, h }));
}

/** Reads the files in the order given, as one statement. `today` is YYYY-MM-DD. */
export async function readStatementFiles(files: File[], today: string, onProgress: Progress): Promise<Draft> {
  // Each page is either words that are certain (a PDF's own text) or a picture that has to be read.
  const pages: ({ words: Word[] } | { picture: Drawing; turns: number })[] = [];
  const closers: (() => unknown)[] = [];
  try {
    for (const file of files) {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      if (!isPdf) {
        const picture = await openPhoto(file);
        closers.push(picture.close);
        pages.push({ picture, turns: 0 });
        continue;
      }
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = `${TOOLS}/pdf.worker.min.mjs`;
      const task = pdfjs.getDocument({ data: await file.arrayBuffer(), standardFontDataUrl: `${TOOLS}/standard_fonts/` });
      closers.push(() => task.destroy());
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
          pages.push({ words });
          continue;
        }
        // No text on the page: it is a scan, so draw it once and read it like a photo.
        const big = page.getViewport({ scale: Math.min(3, MAX_SIDE / Math.max(view.width, view.height)) });
        const { canvas } = newCanvas(big.width, big.height);
        await page.render({ canvas, viewport: big }).promise;
        pages.push({ picture: { width: canvas.width, height: canvas.height, draw: (c, w, h) => c.drawImage(canvas, 0, 0, w, h) }, turns: 0 });
      }
    }

    const pictures = pages.flatMap((p) => ("picture" in p ? [p] : []));
    if (!pictures.length) return readBankWords(pages.map((p) => ("words" in p ? p.words : [])), today);

    const scanner = await startScanner();
    closers.push(scanner.stop);
    for (const p of pictures) if (isSideways(evenLight(greyOf(enlarge(p.picture, 900))))) p.turns = 1;
    const readAll = async (way: number) => {
      const read: Word[][] = [];
      let n = 0;
      for (const p of pages) {
        if ("words" in p) {
          read.push(p.words);
          continue;
        }
        onProgress(++n, pictures.length);
        const words = await scanner.read(WAYS[way]!(p.picture, p.turns));
        // A sideways page can be turned the wrong way round first, which reads as nonsense.
        if (way === 0 && p.turns === 1 && !readable(words)) {
          p.turns = 3;
          read.push(await scanner.read(WAYS[way]!(p.picture, p.turns)));
        } else read.push(words);
      }
      return readBankWords(read, today);
    };
    // Read again, prepared another way, until the payments add up to the bank's own balance.
    const drafts: Draft[] = [];
    const tries = pictures.length > 4 ? 3 : WAYS.length;
    for (let way = 0; way < tries; way++) {
      drafts.push(await readAll(way));
      const best = bestOf(drafts);
      if (checkDraft(best).agrees) return best;
    }
    return bestOf(drafts);
  } finally {
    for (const close of closers) await close();
  }
}

const readable = (words: Word[]) => words.filter((w) => /^£?[\d,]+\.\d{2}$/.test(w.text)).length >= 2;
