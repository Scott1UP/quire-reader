// Choosing words with a finger. It is ours and not the browser's, whose own menu and handles would cover the page.
// Hold a word, then slide: whole words are taken from there to the finger, along the line and down through the lines.

import { inside } from './taps.ts';

/** A piece of a word on the page. A word broken over two lines has two. */
export interface Piece { from: number; to: number; left: number; right: number; top: number; bottom: number }
export interface Span { from: number; to: number }

/** Where the words are in a chapter's text. `breaks` are places a word can't run across, such as the start of a paragraph. */
export function wordsIn(text: string, breaks: number[]): Span[] {
  const out: Span[] = [], stops = [...new Set([0, ...breaks, text.length])].sort((a, b) => a - b);
  for (let i = 1; i < stops.length; i++) for (const m of text.slice(stops[i - 1], stops[i]).matchAll(/[^\s—–]+[—–]*|[—–]+/g)) out.push({ from: stops[i - 1] + m.index, to: stops[i - 1] + m.index + m[0].length });
  return out;
}
/** The word a finger means: the nearest line first, then the nearest word along it. So the margins count as the ends of their lines. */
export function nearest(pieces: Piece[], x: number, y: number, within = Infinity): Piece | null {
  const mid = (p: Piece) => (p.top + p.bottom) / 2, line = pieces.reduce<Piece | null>((best, p) => (!best || Math.abs(mid(p) - y) < Math.abs(mid(best) - y) ? p : best), null);
  if (!line || Math.abs(mid(line) - y) > within) return null;
  const off = (p: Piece) => Math.max(p.left - x, x - p.right, 0);
  return pieces.filter((p) => Math.abs(mid(p) - mid(line)) < (line.bottom - line.top) / 2).reduce((best, p) => (off(p) < off(best) ? p : best));
}

/** Words chosen in a book. They start in chapter `ch`, and stop in chapter `end`, which may be a later one. */
export interface Stretch extends Span { ch: number; end: number }
/** In the order of the book. */
export const starts = (a: Stretch, b: Stretch) => a.ch - b.ch || a.from - b.from, stops = (a: Stretch, b: Stretch) => a.end - b.end || a.to - b.to;
export const unite = (a: Stretch, b: Stretch): Stretch => { const s = starts(a, b) <= 0 ? a : b, e = stops(a, b) >= 0 ? a : b; return { ch: s.ch, from: s.from, end: e.end, to: e.to }; };
export const holds = (a: Stretch, b: Stretch) => starts(a, b) <= 0 && stops(a, b) >= 0;
/** What of it lies in one chapter. An end that is in another chapter is endlessly far away. */
export const partIn = (s: Stretch, ch: number): Span | null => (ch < s.ch || ch > s.end ? null : { from: ch === s.ch ? s.from : -Infinity, to: ch === s.end ? s.to : Infinity });
/** Adds a highlight to those kept. Where it overlaps others, they become one. */
export function keepWith<M extends Stretch>(kept: M[], s: Stretch, make: (s: Stretch) => M): M[] {
  const apart = (m: M) => m.end < s.ch || (m.end === s.ch && m.to <= s.from) || m.ch > s.end || (m.ch === s.end && m.from >= s.to), over = kept.filter((m) => !apart(m));
  return [...kept.filter(apart), make(over.reduce(unite, s))].sort(starts);
}

export interface Hand {
  /** A finger has come down. True if it takes hold of an end of what is chosen, so it needn't wait. Null if it is meant for something else. */
  touch: (x: number, y: number, target: Element) => boolean | null;
  /** It has been held. True if there is a word there. */
  hold: (x: number, y: number) => boolean;
  slide: (x: number, y: number) => void; lift: () => void; skip: string;
}
const HELD = 360, SLIP = 10;
export function onChoose(el: HTMLElement, h: Hand): () => void {
  let from: { x: number; y: number } | null = null, wait = 0, on = false, touched = -1e4;
  const ours = (e: Event) => !inside(e, h.skip), stop = () => { clearTimeout(wait); from = null; if (on) { on = false; h.lift(); } };
  const start = (e: TouchEvent) => {
    touched = performance.now(); stop(); if (e.touches.length > 1 || !ours(e)) return;
    const { clientX: x, clientY: y } = e.touches[0]; const took = h.touch(x, y, e.target as Element); if (took === null) return; from = { x, y }; on = took; if (!on) wait = window.setTimeout(() => { on = h.hold(x, y); }, HELD);
  };
  const move = (e: TouchEvent) => { const { clientX: x, clientY: y } = e.touches[0]; if (on) { if (e.cancelable) e.preventDefault(); h.slide(x, y); } else if (from && Math.hypot(x - from.x, y - from.y) > SLIP) { clearTimeout(wait); from = null; } };
  const end = (e: TouchEvent) => { touched = performance.now(); if (on && e.cancelable) e.preventDefault(); stop(); };
  // a mouse doesn't have to wait, since dragging it means nothing else
  const down = (e: MouseEvent) => { if (performance.now() - touched < 800 || e.button || !ours(e)) return; const took = h.touch(e.clientX, e.clientY, e.target as Element); if (took === null) return; from = { x: e.clientX, y: e.clientY }; on = took; };
  const drag = (e: MouseEvent) => { if (performance.now() - touched < 800 || !from) return; if (!on && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5) { on = h.hold(from.x, from.y); if (!on) from = null; } if (on) h.slide(e.clientX, e.clientY); };
  const menu = (e: Event) => { if (on || from) e.preventDefault(); };
  el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', stop); el.addEventListener('contextmenu', menu); el.addEventListener('mousedown', down); addEventListener('mousemove', drag); addEventListener('mouseup', stop);
  return () => { stop(); el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', stop); el.removeEventListener('contextmenu', menu); el.removeEventListener('mousedown', down); removeEventListener('mousemove', drag); removeEventListener('mouseup', stop); };
}
