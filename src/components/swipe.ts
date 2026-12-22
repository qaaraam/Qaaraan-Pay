/**
 * Swipe left or right on a phone to move between the tab bar's pages. Kept strict so scrolling,
 * typing and the phone's own back gesture are never taken over.
 */
export type Point = { x: number; y: number; at: number };

/** 1 = next page (finger moved left), -1 = previous page, 0 = not a swipe. */
export function swipeStep(start: Point, end: Point, screenWidth: number): -1 | 0 | 1 {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (start.x < 24 || start.x > screenWidth - 24) return 0; // the phone's back gesture
  if (end.at - start.at > 700 || Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 2) return 0;
  return dx < 0 ? 1 : -1;
}

/** Whether a swipe that began here belongs to something else: a box, or a row that scrolls sideways. */
export function ownsSwipe(target: Element, stopAt: Element) {
  if (target.closest("input, textarea, select, dialog")) return true;
  for (let el: Element | null = target; el && el !== stopAt; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

/** Something typed or picked but not sent yet, which leaving the page would lose. */
export function hasUnsent(root: Element) {
  return [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea")].some((el) => {
    if (el instanceof HTMLInputElement && el.type === "file") return !!el.files?.length;
    if (el instanceof HTMLTextAreaElement) return el.value.trim() !== "";
    return el.value !== el.defaultValue;
  });
}
