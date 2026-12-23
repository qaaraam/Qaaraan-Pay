/**
 * Cleans up a photo of a bank statement so its words can be read: evens out shadows, finds how far the
 * lines of text slope and makes them level. Works on plain grey pixels, so it can be tested without a browser.
 */

export type Grey = { data: Uint8ClampedArray; width: number; height: number };

export function toGrey(rgba: Uint8ClampedArray, width: number, height: number): Grey {
  const data = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) data[i] = rgba[p]! * 0.3 + rgba[p + 1]! * 0.59 + rgba[p + 2]! * 0.11;
  return { data, width, height };
}

export function toRgba({ data }: Grey): Uint8ClampedArray<ArrayBuffer> {
  const rgba = new Uint8ClampedArray(data.length * 4);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    rgba[p] = rgba[p + 1] = rgba[p + 2] = data[i]!;
    rgba[p + 3] = 255;
  }
  return rgba;
}

/** Turns the picture a quarter turn clockwise. */
export function quarterTurn({ data, width, height }: Grey): Grey {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out[x * height + (height - 1 - y)] = data[y * width + x]!;
  return { data: out, width: height, height: width };
}

/** Makes the paper white everywhere, so a shadow or a yellow lamp does not hide the ink. */
export function evenLight({ data, width, height }: Grey): Grey {
  const size = Math.max(12, Math.round(Math.min(width, height) / 28));
  const cols = Math.ceil(width / size);
  const rows = Math.ceil(height / size);
  const paper = new Float32Array(cols * rows);
  const counts = new Uint32Array(256);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      counts.fill(0);
      let n = 0;
      for (let y = r * size; y < Math.min(height, (r + 1) * size); y += 2) {
        for (let x = c * size; x < Math.min(width, (c + 1) * size); x += 2) {
          counts[data[y * width + x]!]!++;
          n++;
        }
      }
      // The paper is the brighter part of each small square.
      let level = 255;
      for (let seen = counts[255]!; seen < n * 0.2 && level > 0; seen += counts[level]!) level--;
      paper[r * cols + c] = Math.max(level, 40);
    }
  }
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    const fy = Math.min(rows - 1, Math.max(0, y / size - 0.5));
    const r0 = Math.floor(fy);
    const r1 = Math.min(rows - 1, r0 + 1);
    const wy = fy - r0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(cols - 1, Math.max(0, x / size - 0.5));
      const c0 = Math.floor(fx);
      const c1 = Math.min(cols - 1, c0 + 1);
      const wx = fx - c0;
      const top = paper[r0 * cols + c0]! * (1 - wx) + paper[r0 * cols + c1]! * wx;
      const low = paper[r1 * cols + c0]! * (1 - wx) + paper[r1 * cols + c1]! * wx;
      const share = data[y * width + x]! / (top * (1 - wy) + low * wy);
      // Nearly white becomes white; the ink keeps its soft edges.
      out[y * width + x] = Math.max(0, Math.min(255, (share - 0.25) * 365));
    }
  }
  return { data: out, width, height };
}

/** Ink points of a level-lit picture. Solid dark areas (a table, a phone's edge) are left out. */
function inkPoints({ data, width, height }: Grey) {
  const xs: number[] = [];
  const ys: number[] = [];
  const step = Math.max(1, Math.round(width / 900));
  for (let y = step; y < height - step; y += step) {
    for (let x = step; x < width - step; x += step) {
      const i = y * width + x;
      if (data[i]! < 130 && (data[i - step * width]! > 170 || data[i + step * width]! > 170)) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  return { xs, ys, step };
}

type Points = ReturnType<typeof inkPoints>;

/** How sharply the ink falls into rows when read along this slope. */
function rowScore({ xs, ys, step }: Points, slope: number, width: number, from: number, to: number) {
  const size = Math.ceil((to - from) / step) + 3;
  const hist = new Uint32Array(size);
  let n = 0;
  for (let i = 0; i < xs.length; i++) {
    const at = ys[i]! - (xs[i]! - width / 2) * slope;
    if (at < from || at >= to) continue;
    hist[Math.round((at - from) / step)]!++;
    n++;
  }
  let sum = 0;
  for (let i = 1; i < size; i++) sum += (hist[i]! - hist[i - 1]!) ** 2;
  return { score: n ? sum / n : 0, n };
}

function bestSlope(points: Points, width: number, from: number, to: number, middle: number, reach: number) {
  let best = middle;
  let top = -1;
  for (let step = reach / 12; step > 0.0008; step /= 4) {
    const centre = best;
    const span = step === reach / 12 ? 12 : 4;
    for (let k = -span; k <= span; k++) {
      const { score } = rowScore(points, centre + k * step, width, from, to);
      if (score > top) [best, top] = [centre + k * step, score];
    }
  }
  return { slope: best, score: top };
}

/** Strips are scored apart, as the slope changes down a page photographed at an angle. */
function inBands(points: Points, { width, height }: Grey) {
  const bands = 6;
  let sum = 0;
  for (let b = 0; b < bands; b++) {
    const from = (b * height) / bands;
    const { slope, score } = bestSlope(points, width, from, from + height / bands, 0, 0.14);
    sum += score * rowScore(points, slope, width, from, from + height / bands).n;
  }
  return sum / Math.max(1, points.xs.length);
}

/** True when the lines of text run up and down the picture instead of across it. */
export function isSideways(level: Grey): boolean {
  const across = inkPoints(level);
  const turned = quarterTurn(level);
  const along = inkPoints(turned);
  return inBands(along, turned) > inBands(across, level) * 1.3;
}

/** Slope of the text at the top, middle and bottom. They differ when the photo is taken at an angle. */
export function slopes(level: Grey): { y: number; slope: number }[] {
  const points = inkPoints(level);
  const { width, height } = level;
  const whole = bestSlope(points, width, 0, height, 0, 0.14).slope;
  const bands = 6;
  const found: { y: number; slope: number; n: number }[] = [];
  for (let b = 0; b < bands; b++) {
    const from = (b * height) / bands;
    const to = from + height / bands;
    const { slope } = bestSlope(points, width, from, to, whole, 0.06);
    const { n } = rowScore(points, slope, width, from, to);
    found.push({ y: (from + to) / 2, slope, n });
  }
  // A straight line through the bands: slope changes evenly down the page. Odd bands are left out.
  const enough = found.filter((f) => f.n > points.xs.length / bands / 4);
  let use = enough;
  let line = { a: whole, b: 0 };
  for (let round = 0; round < 3 && use.length >= 3; round++) {
    const n = use.reduce((s, f) => s + f.n, 0);
    const my = use.reduce((s, f) => s + f.n * f.y, 0) / n;
    const ms = use.reduce((s, f) => s + f.n * f.slope, 0) / n;
    const b = use.reduce((s, f) => s + f.n * (f.y - my) * (f.slope - ms), 0) / Math.max(1, use.reduce((s, f) => s + f.n * (f.y - my) ** 2, 0));
    line = { a: ms - b * my, b };
    const off = (f: { y: number; slope: number }) => Math.abs(f.slope - line.a - line.b * f.y);
    if (use.every((f) => off(f) < 0.006)) break;
    const worst = use.reduce((w, f) => (off(f) > off(w) ? f : w));
    use = use.filter((f) => f !== worst);
  }
  return [0, height].map((y) => ({ y, slope: line.a + line.b * y }));
}

/** Slides each column of pixels up or down so that every line of text is level. */
export function straighten(picture: Grey, [top, bottom]: { y: number; slope: number }[]): Grey {
  const { data, width, height } = picture;
  const out = new Uint8ClampedArray(data.length).fill(255);
  const change = (bottom!.slope - top!.slope) / height;
  for (let y = 0; y < height; y++) {
    const slope = top!.slope + change * y;
    for (let x = 0; x < width; x++) {
      const from = y + (x - width / 2) * slope;
      const y0 = Math.floor(from);
      if (y0 < 0 || y0 + 1 >= height) continue;
      const w = from - y0;
      out[y * width + x] = data[y0 * width + x]! * (1 - w) + data[(y0 + 1) * width + x]! * w;
    }
  }
  return { data: out, width, height };
}
