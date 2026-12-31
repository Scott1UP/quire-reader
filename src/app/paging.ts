/** Splits a list into pages. The first can hold fewer, because something sits above it. */
export function pagesOf(count: number, first: number, rest: number): { from: number; to: number }[] {
  const out = [{ from: 0, to: Math.min(count, Math.max(0, first)) }], each = Math.max(1, rest);
  while (out.at(-1)!.to < count) { const from = out.at(-1)!.to; out.push({ from, to: Math.min(count, from + each) }); }
  return out;
}
/** The page an item is on. Below zero is the first page, which may hold no items at all. */
export const pageWith = (pages: { from: number; to: number }[], item: number) => (item < 0 ? 0 : Math.max(0, pages.findIndex((p) => item >= p.from && item < p.to)));
/** How far through the book a spot is, counted in characters, so it is the same at every text size. */
export const through = (chapters: { chars: number }[], ch: number, off: number) => {
  let before = 0, total = 0; chapters.forEach((c, i) => { if (i < ch) before += c.chars; total += c.chars; });
  return total ? Math.min(1, (before + off) / total) : 0;
};
/** Part of a row: these of its lines. */
export interface Part { item: number; from: number; to: number }
/** Splits rows of different heights into pages, `lines` being how many each has. A row of more than `most` lines can go on over the page, as a paragraph does in a book. */
export function flow(lines: number[], room: number, line: number, pad: number, most: number): Part[][] {
  const out: Part[][] = [[]]; let left = room; const next = () => { out.push([]); left = room; };
  lines.forEach((all, item) => {
    for (let from = 0; from < all;) {
      const fits = Math.floor((left - pad) / line), here = out.at(-1)!;
      if (fits < all - from && here.length && (all <= most || fits < most)) { next(); continue; }
      const to = Math.min(all, from + Math.max(1, fits)); here.push({ item, from, to }); left -= pad + (to - from) * line; from = to; if (from < all) next();
    }
  });
  return out;
}
/** The page a line is on, or the nearest before it if the row has since grown shorter. */
export const pageAt = (pages: Part[][], at: { item: number; from: number }) => Math.max(0, pages.findLastIndex(([p]) => p && (p.item < at.item || (p.item === at.item && p.from <= at.from))));
