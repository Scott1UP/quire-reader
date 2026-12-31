// Lists turn like pages instead of scrolling, which e-ink is bad at.
import { Button } from '@base-ui/react/button';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useRoller } from './Case.tsx';
import { Icon } from './controls.tsx';
import { pageWith, pagesOf } from './paging.ts';
import { FAR, flick } from './taps.ts';

/** The room a list has, and the ways to turn it: the roller, a swipe and two buttons. `size` hears how big the room is. */
export function Sheets({ box, size, count, page, to, children }: { box: RefObject<HTMLDivElement | null>; size: (width: number, height: number) => void; count: number; page: number; to: (page: number) => void; children: ReactNode }) {
  useLayoutEffect(() => { const e = box.current!, look = () => size(e.clientWidth, e.clientHeight), o = new ResizeObserver(look); look(); o.observe(e); return () => o.disconnect(); }, [box, size]);
  const go = (n: number) => to(Math.max(0, Math.min(count - 1, page + n)));
  useRoller({ turn: go });
  const goNow = useRef(go); goNow.current = go;
  useEffect(() => { // a swipe turns the list, and must not also press what it started on
    const e = box.current!; let from: Touch | null = null;
    const start = (t: TouchEvent) => { from = t.touches.length === 1 ? t.touches[0] : null; }, end = (t: TouchEvent) => { const f = from, to = t.changedTouches[0]; from = null; if (!f) return; const dx = to.clientX - f.clientX, dy = to.clientY - f.clientY; if (Math.max(Math.abs(dx), Math.abs(dy)) <= FAR) return; if (t.cancelable) t.preventDefault(); goNow.current(flick(dx, dy)); };
    e.addEventListener('touchstart', start, { passive: true }); e.addEventListener('touchend', end, { passive: false }); return () => { e.removeEventListener('touchstart', start); e.removeEventListener('touchend', end); };
  }, [box]);
  return (
    <>
      <div className="paged" ref={box}>{children}</div>
      {count > 1 && <nav className="pager" aria-label="Pages"><Button disabled={page === 0} onClick={() => go(-1)} aria-label="Previous page"><Icon name="left" /></Button><span aria-live="polite">{page + 1} of {count}</span><Button disabled={page === count - 1} onClick={() => go(1)} aria-label="Next page"><Icon name="right" /></Button></nav>}
    </>
  );
}

/** A list whose rows are all the same height. */
export function Paged<T>({ items, row, lead = null, leadHeight = 0, render, start = -1, empty }: { items: T[]; row: number; lead?: ReactNode; leadHeight?: number; render: (item: T, i: number) => ReactNode; start?: number; empty?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [height, setHeight] = useState(0), [at, setAt] = useState(start), size = useCallback((_: number, h: number) => setHeight(h), []);
  const pages = pagesOf(items.length, Math.floor((height - leadHeight) / row), Math.floor(height / row)), page = pageWith(pages, at);
  return (
    <Sheets box={box} size={size} count={pages.length} page={page} to={(n) => setAt(n ? pages[n].from : -1)}>
      {height > 0 && <>{page === 0 && lead}{items.length ? <ul>{items.slice(pages[page].from, pages[page].to).map((item, i) => <li key={pages[page].from + i} style={{ height: row }}>{render(item, pages[page].from + i)}</li>)}</ul> : empty}</>}
    </Sheets>
  );
}
