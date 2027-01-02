// Touching a page. Listeners sit on the page itself, and a tap is taken from whichever arrives: the touch, or the click after it.
// iPhones have dropped one or the other here before, so neither is relied on alone.
export interface Taps { tap: (x: number, y: number, on: HTMLElement) => void; swipe?: (dx: number, dy: number) => void; skip?: string; /** Words are chosen, so a touch is about those. */ chosen?: () => boolean }

export const FAR = 36;
/** Whether a touch began inside one of these. The path is asked, because what was pressed can be off the page by now: a button that changes its icon, say. */
export const inside = (e: Event, these: string) => e.composedPath().some((n) => n instanceof Element && n.matches(these));
/** Which way a finger went, or 0 if it hardly moved. */
export const flick = (dx: number, dy: number, sideways = false) => { const x = Math.abs(dx), y = Math.abs(dy); if (sideways) return x > FAR && x > y * 1.4 ? (dx < 0 ? 1 : -1) : 0; const far = x > y ? dx : dy; return Math.abs(far) > FAR ? (far < 0 ? 1 : -1) : 0; };

export function onTaps(el: HTMLElement, { tap, swipe, skip = '', chosen = () => false }: Taps): () => void {
  let from: { x: number; y: number; t: number; had: boolean } | null = null, press: { x: number; y: number; had: boolean } | null = null, done = -1e4;
  const ours = (e: Event) => !(skip && inside(e, skip));
  const start = (e: TouchEvent) => { from = null; if (e.touches.length > 1 || !ours(e)) return; const { clientX: x, clientY: y } = e.touches[0]; from = { x, y, t: performance.now(), had: chosen() }; };
  const end = (e: TouchEvent) => {
    const f = from; from = null; if (!f) return;
    const { clientX: x, clientY: y } = e.changedTouches[0], dx = x - f.x, dy = y - f.y, now = performance.now();
    if (f.had) { done = now; return; } // this touch only lets go of the words that were chosen
    if (chosen()) return;
    const still = Math.hypot(dx, dy) < 14;
    if (still && now - f.t > 500) return; // holding a word chooses it
    if (!still && (!swipe || Math.max(Math.abs(dx), Math.abs(dy)) <= FAR)) return;
    if (e.cancelable) e.preventDefault(); // so the click that follows can't land on what this opens
    done = now; if (still) tap(x, y, e.target as HTMLElement); else swipe?.(dx, dy);
  };
  const cancel = () => { from = null; };
  const down = (e: MouseEvent) => { press = { x: e.clientX, y: e.clientY, had: chosen() }; };
  const click = (e: MouseEvent) => {
    const p = press; press = null;
    if (performance.now() - done < 600 || !ours(e) || chosen() || p?.had) return;
    if (p && e.detail && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 14) return;
    tap(e.clientX, e.clientY, e.target as HTMLElement);
  };
  el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', cancel); el.addEventListener('mousedown', down); el.addEventListener('click', click);
  return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', cancel); el.removeEventListener('mousedown', down); el.removeEventListener('click', click); };
}

/**
 * Keeps the browser from sliding the page sideways, for those that do so whatever `touch-action` says. Leaves alone anything that scrolls sideways.
 * Beside the roller it can't slide any way at all: with the phone on its side, the roller is pulled up and down. A page that has slid
 * all the same is put back, or touches would land beside what they are meant for.
 */
export function holdStill(): () => void {
  let from: { x: number; y: number } | null = null, ours: boolean | null = null;
  const start = (e: TouchEvent) => { const t = e.touches[0]; from = e.touches.length === 1 && !(e.target as Element).closest('.cloths[data-row], input') ? { x: t.clientX, y: t.clientY } : null; ours = (e.target as Element).closest('.chin') ? true : null; };
  const move = (e: TouchEvent) => {
    if (!from || e.touches.length > 1) return;
    if (ours === null) { const dx = Math.abs(e.touches[0].clientX - from.x), dy = Math.abs(e.touches[0].clientY - from.y); if (Math.max(dx, dy) < 4) return; ours = dx > dy; }
    if (ours && e.cancelable) e.preventDefault();
  };
  const straighten = () => { if ((scrollX || scrollY) && !document.activeElement?.matches('input')) scrollTo(0, 0); }; // a keyboard moves the page on purpose
  document.addEventListener('touchstart', start, { passive: true }); document.addEventListener('touchmove', move, { passive: false }); document.addEventListener('touchend', straighten); addEventListener('resize', straighten);
  return () => { document.removeEventListener('touchstart', start); document.removeEventListener('touchmove', move); document.removeEventListener('touchend', straighten); removeEventListener('resize', straighten); };
}
