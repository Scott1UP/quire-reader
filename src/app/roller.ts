// The roller: a narrow milled wheel set into a slot, so you only see a sliver of it. Its texture lies around a cylinder, and closes up as it curves away at the ends.
import type { CaseStyle } from './case.ts';

export const WIDE = 104, TALL = 16;
/** How far you pull before the page turns. */
export const NOTCH = 22;
const R = 58, EDGE = R * Math.asin(WIDE / 2 / R), n = (v: number) => +v.toFixed(2);
/** Where a point on the wheel shows, `along` its surface from the middle. */
export const seen = (along: number) => WIDE / 2 + R * Math.sin(Math.max(-EDGE, Math.min(EDGE, along)) / R);
/** A cut across the wheel from `a` to `b`. `lean` moves its foot along, for a slanted one. */
const cut = (a: number, b: number, lean = 0) => { const x = seen(a), w = seen(b) - x, u = seen(a + lean), v = seen(b + lean) - u; return Math.max(w, v) > .05 ? `M${n(x)} 0h${n(w)}L${n(u + v)} ${TALL}h${n(-v)}z` : ''; };
const dot = (at: number, y: number, r: number, up = 0) => { const k = Math.cos(at / R), rx = r * k; return Math.abs(at) < EDGE + r * 2 ? `M${n(WIDE / 2 + R * Math.sin(at / R) - up * k - rx)} ${n(y - up)}a${n(rx)} ${r} 0 1 0 ${n(rx * 2)} 0a${n(rx)} ${r} 0 1 0 ${n(-rx * 2)} 0z` : ''; };
const STEP: Record<CaseStyle['roller'], number> = { milled: 3.4, ribbed: 7.5, dotted: 6, diamond: 6 };

/** The wheel turned by `at` pixels, as two paths: its shadows and its lights. */
export function wheel(kind: CaseStyle['roller'], at: number): [dark: string, light: string] {
  const step = STEP[kind]; let dark = '', light = '';
  for (let a = ((at % step) + step) % step - Math.ceil((EDGE + TALL) / step) * step; a < EDGE + TALL; a += step) {
    if (kind === 'milled') { dark += cut(a, a + 1.5); light += cut(a + 1.5, a + 2.2); }
    else if (kind === 'ribbed') { dark += cut(a, a + 2.5); light += cut(a + 2.5, a + 3.5); }
    else if (kind === 'dotted') [3.2, 8, 12.8].forEach((y, i) => { const x = a + (i % 2) * step / 2; dark += dot(x, y, 1.7); light += dot(x, y, .6, .5); });
    else for (const lean of [TALL, -TALL]) { dark += cut(a, a + 1.3, lean); light += cut(a + 1.3, a + 1.8, lean); }
  }
  return [dark, light];
}

/** Speeds are in pixels a millisecond. An ordinary swipe stays under one, and a fast one goes well past `FAST`. While it is fast, a page goes by every `EACH` pixels. */
const FAST = 1.2, STILL_FAST = .7, EACH = 34;
/** One stroke of the thumb, and the pages it turns. One stroke is one page however far it goes, unless it is fast. Stopping or pulling back starts another. */
export class Stroke {
  fast = false; private way = 0; private base: number; private far: number; private seen: { x: number; t: number }[];
  constructor(x: number, t: number) { this.base = this.far = x; this.seen = [{ x, t }]; }
  /** How many steps this move takes the wheel, and which way: below zero is to the left. */
  move(x: number, t: number): number {
    const seen = this.seen = [...this.seen.filter((s) => t - s.t <= 260), { x, t }], old = seen[0];
    if (this.way && t - old.t >= 200 && seen.every((s) => Math.abs(s.x - x) < 4)) { this.way = 0; this.base = x; this.fast = false; }
    if (!this.way) { const d = x - this.base; if (Math.abs(d) < NOTCH) return 0; this.way = Math.sign(d); this.far = this.base = x; return this.way; }
    if ((x - this.far) * this.way > 0) this.far = x;
    if ((this.far - x) * this.way >= NOTCH) { this.way = -this.way; this.far = this.base = x; this.fast = false; return this.way; }
    const from = seen.find((s) => t - s.t <= 80)!, speed = (x - from.x) * this.way / Math.max(32, t - from.t); this.fast = speed > (this.fast ? STILL_FAST : FAST);
    if (!this.fast) { this.base = x; return 0; }
    const n = Math.max(0, Math.floor((x - this.base) * this.way / EACH)); this.base += n * EACH * this.way; return n * this.way;
  }
  /** Let go: a pull that got more than halfway drops into the next step. */
  end(x: number): number { const d = x - this.base; return !this.way && Math.abs(d) >= NOTCH / 2 ? Math.sign(d) : 0; }
}
