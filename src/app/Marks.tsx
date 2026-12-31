// The list of highlights. Each row is as tall as its words, up to four lines; the rest is behind "Show more".
// The lines are measured here and not left to the browser: Safari won't cut text off inside a button, and has no way to put a link after the cut.
import { Button } from '@base-ui/react/button';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { starts } from './choose.ts';
import { Icon } from './controls.tsx';
import { Sheets } from './Paged.tsx';
import { flow, pageAt } from './paging.ts';
import type { Mark } from './store.ts';

/** In pixels, and the same in styles.css: one line, and the space above and below the words together. */
const LINE = 22, PAD = 34, MOST = 4, MORE = 'Show more', LESS = 'Show less';
interface Row { text: string; lines: number; link: '' | typeof MORE | typeof LESS }

/** Measures rows in a list this wide. */
function measure(box: HTMLElement, marks: Mark[], open: Set<number>): Row[] {
  const row = document.createElement('div'), p = document.createElement('p'), end = document.createElement('i'); row.className = 'mark'; row.style.cssText = 'position:absolute;visibility:hidden;width:100%'; end.className = 'round'; row.append(p, end); box.append(row);
  const link = document.createElement('span'); link.className = 'more';
  const lines = (text: string, more = '') => { p.textContent = more ? `${text} ` : text; if (more) { link.textContent = more; p.append(link); } return Math.round(p.offsetHeight / LINE); };
  const out = marks.map((m): Row => {
    const flat = m.text.replace(/\s+/g, ' '), all = lines(flat); if (all <= MOST) return { text: flat, lines: all, link: '' };
    if (open.has(m.at)) return { text: m.text, lines: lines(m.text, LESS), link: LESS };
    const cut = (n: number) => { const s = flat.slice(0, n), whole = s.replace(/\s+\S*$/, ''); return `${(whole || s).replace(/[\s.,;:—–-]+$/, '')}…`; };
    let lo = 1, hi = Math.min(flat.length - 1, 1000); while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lines(cut(mid), MORE) <= MOST) lo = mid; else hi = mid - 1; }
    return { text: cut(lo), lines: lines(cut(lo), MORE), link: MORE };
  });
  row.remove(); return out;
}

/** `take` takes a highlight off the page and `put` puts it back. One that is taken off keeps its place here until the list is closed, so the rest don't move under your finger. */
export function Marks({ marks: kept, go, take, put }: { marks: Mark[]; go: (m: Mark) => void; take: (m: Mark) => void; put: (m: Mark) => void }) {
  const [gone, setGone] = useState<Mark[]>([]), marks = useMemo(() => [...kept, ...gone].sort(starts), [kept, gone]);
  const box = useRef<HTMLDivElement>(null), [room, setRoom] = useState({ width: 0, height: 0 }), [open, setOpen] = useState<Set<number>>(new Set()), [rows, setRows] = useState<Row[]>([]), [font, setFont] = useState(0), [at, setAt] = useState({ item: 0, from: 0 });
  const size = useCallback((width: number, height: number) => setRoom((r) => (r.width === width && r.height === height ? r : { width, height })), []);
  useEffect(() => { let here = true; void document.fonts.load('16px Literata').then(() => here && setFont((n) => n + 1), () => {}); return () => { here = false; }; }, []);
  useLayoutEffect(() => { if (room.width) setRows(measure(box.current!, marks, open)); }, [marks, open, room.width, font]);
  const pages = useMemo(() => flow(rows.map((r) => r.lines), room.height, LINE, PAD, MOST), [rows, room.height]), page = pageAt(pages, at);
  const drop = (m: Mark) => { take(m); setGone((all) => [...all, m]); setOpen((was) => new Set([...was].filter((id) => id !== m.at))); }, back = (m: Mark) => { put(m); setGone((all) => all.filter((o) => o !== m)); };
  const flip = (id: number) => setOpen((was) => { const now = new Set(was); if (!now.delete(id)) now.add(id); return now; });
  return (
    <Sheets box={box} size={size} count={pages.length} page={page} to={(n) => setAt(pages[n][0])}>
      {marks.length ? <ul>{pages[page].map(({ item, from, to }) => { const m = marks[item], r = rows[item], out = gone.includes(m); return m && r && (
        <li key={`${m.at} ${from}`} className="mark" style={{ height: PAD + (to - from) * LINE }}>
          {out ? <p role="status" className="gone">Highlight removed</p> : <div style={to - from < r.lines ? { height: (to - from) * LINE, overflow: 'hidden' } : undefined}><p style={{ marginTop: -from * LINE }}>
            <Button nativeButton={false} render={<span />} className="words" onClick={() => go(m)}>{r.text}</Button>
            {r.link && to === r.lines && <>{' '}<Button nativeButton={false} render={<span />} className="more" aria-expanded={r.link === LESS} onClick={() => flip(m.at)}>{r.link}</Button></>}
          </p></div>}
          {/* the same button does both, so focus stays on it */}
          <Button className={out ? 'undo' : 'round'} aria-label={out ? 'Undo, put the highlight back' : 'Remove highlight'} onClick={() => (out ? back(m) : drop(m))}>{out ? 'Undo' : <Icon name="close" />}</Button>
        </li>); })}</ul> : <p className="none">Hold a word to choose it, then highlight.</p>}
    </Sheets>
  );
}
