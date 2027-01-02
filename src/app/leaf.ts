// One sheet of the screen: a chapter flowed into columns, one column to a page. The reader has two and swaps them.
import { partIn, wordsIn, type Piece, type Span, type Stretch } from './choose.ts';
import type { Book } from './epub.ts';
import { setRag } from './rag.ts';

export class Leaf {
  el = document.createElement('div');
  flow = document.createElement('div');
  ch = -1; page = 0; pages = 1;
  private stride = 1; private urls: string[] = []; private texts: { node: Text; from: number }[] = []; private chars = 0; private split: Span[] | null = null; private breaks: { at: number; line: boolean }[] = [];
  // Copies of the text in other colors, cut to the shape of the highlighted lines: one for those kept, one for the words being chosen. The browser's own way to color words does nothing in Safari where text can't be selected.
  private inks: Record<string, HTMLElement> = {}; private marked: Record<string, Span[]> = {};
  constructor() { this.el.className = 'leaf'; this.flow.className = 'flow'; this.el.append(this.flow); }

  async fill(book: Book, ch: number) {
    if (this.ch === ch) return;
    this.clear(); this.load(book, ch);
    const waits: Promise<unknown>[] = [];
    for (const img of this.flow.querySelectorAll('img')) {
      const blob = book.images[img.dataset.name ?? '']; if (!blob) { img.remove(); continue; }
      const url = URL.createObjectURL(blob); this.urls.push(url); img.src = url; waits.push(img.decode().catch(() => {}));
    }
    await Promise.all(waits);
  }
  private load(book: Book, ch: number) {
    this.ch = ch; this.flow.innerHTML = book.chapters[ch].html; // made from a fixed list of tags with no attributes of the book's own, see epub.ts
    this.index();
  }
  private index() {
    const walk = document.createTreeWalker(this.flow, NodeFilter.SHOW_TEXT); this.texts = []; this.chars = 0; this.split = null;
    for (let n; (n = walk.nextNode());) { this.texts.push({ node: n as Text, from: this.chars }); this.chars += (n as Text).length; }
  }
  private wipe() { Object.values(this.inks).forEach((e) => e.remove()); this.inks = {}; }
  /** The words of a stretch, from every chapter it runs through. At once, because a phone lets you copy only while it is still handling the tap. */
  static say(book: Book, s: Stretch): string {
    const out: string[] = []; for (let ch = s.ch; ch <= s.end; ch++) { const l = new Leaf(); l.load(book, ch); out.push(l.say(partIn(s, ch)!)); }
    return out.filter(Boolean).join('\n\n');
  }
  clear() { this.urls.forEach((u) => URL.revokeObjectURL(u)); this.urls = []; this.ch = -1; this.flow.replaceChildren(); this.wipe(); this.marked = {}; }

  measure(width: number, gap: number) {
    this.flow.style.columnWidth = `${width}px`; this.flow.style.columnGap = `${gap}px`; this.stride = width + gap;
    setRag(this.flow); this.index(); this.wipe(); // the letters are where they were in the text, but in other pieces of it
    this.pages = Math.max(1, Math.round((this.flow.scrollWidth + gap) / this.stride));
  }
  show(page: number) { this.page = Math.max(0, Math.min(this.pages - 1, page)); this.flow.style.transform = `translateX(${-this.page * this.stride}px)`; this.reach(); this.draw(); }
  /** The Tab key stops only at the buttons on this page. */
  private reach() { const left = this.flow.getBoundingClientRect().left, k = this.el.getBoundingClientRect().width / this.el.offsetWidth || 1; for (const b of this.flow.querySelectorAll('button')) b.tabIndex = Math.floor((b.getBoundingClientRect().left - left + 1) / k / this.stride) === this.page ? 0 : -1; }

  private spot(off: number): { node: Text; at: number } | null {
    let lo = 0, hi = this.texts.length - 1; if (hi < 0) return null;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.texts[mid].from <= off) lo = mid; else hi = mid - 1; }
    const t = this.texts[lo]; return { node: t.node, at: Math.max(0, Math.min(t.node.length, off - t.from)) };
  }
  range(from: number, to: number): Range | null { const a = this.spot(from), b = this.spot(to); if (!a || !b) return null; const r = document.createRange(); r.setStart(a.node, a.at); r.setEnd(b.node, b.at); return r; }
  pageOf(off: number): number {
    // a space at the end of a line has no box, so look a little further on
    for (let o = Math.min(off, this.chars - 1), i = 0; o >= 0 && o < this.chars && i < 40; o++, i++) { const b = this.range(o, o + 1)?.getClientRects()[0]; if (b && b.width) return Math.max(0, Math.floor((b.left - this.flow.getBoundingClientRect().left + 1) / this.stride)); }
    return off >= this.chars - 1 ? this.pages - 1 : 0;
  }
  /** The first character on the page that is showing. */
  offset(): number { return this.startOf(this.page); }
  private startOf(page: number): number { let lo = 0, hi = Math.max(0, this.chars - 1); if (!page) return 0; while (lo < hi) { const mid = (lo + hi) >> 1; if (this.pageOf(mid) >= page) hi = mid; else lo = mid + 1; } return lo; }
  /** The words on the page that is showing, and where they lie. */
  words(): Piece[] {
    this.read();
    const a = this.offset(), b = this.page < this.pages - 1 ? this.startOf(this.page + 1) : this.chars;
    return this.split!.filter((w) => w.to > a && w.from < b).flatMap((w) => this.pieces(w));
  }
  /** Finds where the words and paragraphs are, once for each chapter. */
  private read() {
    if (!this.split) {
      this.breaks = []; let was: Element | null = null;
      for (const { node, from } of this.texts) { const b = node.parentElement!.closest('p, h1, h2, h3, h4, h5, h6, li, td, th, dt, dd, pre, figcaption, div, blockquote, section'), line = node.previousSibling?.nodeName === 'BR' && !(node.previousSibling as Element).classList.contains('set'); if (b !== was || line) this.breaks.push({ at: from, line: b === was }); was = b; }
      this.split = wordsIn(this.texts.map((t) => t.node.data).join(''), this.breaks.map((b) => b.at));
    }
  }
  /** The parts of the page a span of text covers, line by line. */
  pieces({ from, to }: Span): Piece[] { const box = this.el.getBoundingClientRect(); return [...this.range(from, to)?.getClientRects() ?? []].filter((r) => r.width > .5 && r.left > box.left - 4 && r.left < box.right).map(({ left, right, top, bottom }) => ({ from, to, left, right, top, bottom })); }
  /** The words themselves, with their paragraphs and lines kept apart. */
  say({ from, to }: Span): string {
    this.read();
    let out = '', at = from; const add = (end: number, then: string) => { const t = this.range(at, end)?.toString().replace(/\s+/g, ' ').trim(); if (t) out += t + then; at = end; };
    for (const b of this.breaks) if (b.at > from && b.at < to) add(b.at, b.line ? '\n' : '\n\n'); add(to, ''); return out.trim();
  }
  /** A few words before and after a spot, for the window that shows where a highlight will stop. Only from the paragraph the highlight stops in: past its last word there is nothing. */
  around(edge: number, end: 'a' | 'b'): { before: string; after: string } {
    const all = this.split ?? [], i = all.findIndex((w) => (end === 'a' ? w.from >= edge : w.to >= edge)); if (i < 0) return { before: '', after: '' };
    const from = this.breaks.findLast((b) => b.at <= all[i].from)?.at ?? 0, to = this.breaks.find((b) => b.at > all[i].from)?.at ?? this.chars, cut = end === 'a' ? i : i + 1;
    const say = (w: Span[]) => { const own = w.filter((x) => x.from >= from && x.to <= to); return own.length ? this.say({ from: own[0].from, to: own.at(-1)!.to }) : ''; };
    return { before: say(all.slice(Math.max(0, cut - 4), cut)), after: say(all.slice(cut, cut + 4)) };
  }
  /** Colors these words: those kept, and those being chosen. */
  mark(kept: Span[], live: Span[]) { this.marked = { kept, live }; this.draw(); }
  private draw() { for (const k of ['kept', 'live']) this.paint(k, this.marked[k] ?? []); }
  private paint(kind: string, spans: Span[]) {
    let ink = this.inks[kind]; const rows = spans.flatMap((s) => this.pieces(s)); if (!rows.length) { if (ink) ink.hidden = true; return; }
    if (!ink) { ink = this.inks[kind] = document.createElement('div'); ink.className = `ink ${kind}`; ink.ariaHidden = 'true'; ink.inert = true; ink.append(this.flow.cloneNode(true)); if (kind === 'kept') this.flow.after(ink); else this.el.append(ink); }
    const copy = ink.firstChild as HTMLElement, box = this.el.getBoundingClientRect(), k = this.el.offsetWidth / box.width || 1, n = (v: number) => Math.round(v * k * 10) / 10;
    ink.hidden = false; copy.style.cssText = this.flow.style.cssText;
    ink.style.clipPath = `path("${rows.map((r) => `M${n(r.left - box.left) - 2} ${n(r.top - box.top)}H${n(r.right - box.left) + 2}V${n(r.bottom - box.top)}H${n(r.left - box.left) - 2}Z`).join('')}")`;
  }
}
