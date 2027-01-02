// Reading a book. Two sheets take turns: one shows the page, the other waits, and is the faint ghost e-ink leaves behind.
import { Button } from '@base-ui/react/button';
import { Dialog } from '@base-ui/react/dialog';
import { Tabs } from '@base-ui/react/tabs';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRoller } from './Case.tsx';
import { Icon } from './icons.tsx';
import { holds, keepWith, nearest, onChoose, partIn, starts, unite, type Piece, type Stretch } from './choose.ts';
import type { Book } from './epub.ts';
import { Leaf } from './leaf.ts';
import { Look } from './Look.tsx';
import { Marks } from './Marks.tsx';
import { Paged } from './Paged.tsx';
import { through } from './paging.ts';
import { percent, type Place } from './shelf.ts';
import { startOf } from './start.ts';
import { loadMarks, saveMarks, type Mark, type Settings } from './store.ts';
import { flick, onTaps } from './taps.ts';

const SKIP = '.bar, .look, .over, .notice'; // these look after their own touches
const GHOST = .035, FULL = 6, REST = 800; // REST is in styles.css too
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The words before and after the end that is moving, and the corner to show them in. */
interface View { end: 'a' | 'b'; before: string; after: string; left: boolean }
/** Just above the words, or just below them if they start at the top. If they fill the page, over the line at the foot. */
const TALL = 34;
function beside({ first, last, box }: { first: Piece; last: Piece; box: DOMRect }): React.CSSProperties {
  const over = first.top - box.top - TALL - 14, under = last.bottom - box.top + 14, up = over >= 4, p = up || under + TALL > box.height - 4 ? first : last;
  return { top: up ? over : Math.min(under, box.height - TALL - 2), left: `clamp(88px, ${Math.round((p.left + p.right) / 2 - box.left)}px, calc(100% - 88px))`, height: TALL };
}

export function Reader({ book, place, settings, change, onPlace, onClose, onRemove, onPart, flash }: {
  book: Book; place: Place | undefined; settings: Settings; change: (s: Partial<Settings>) => void;
  onPlace: (p: Omit<Place, 'at'>) => void; onClose: () => void; onRemove?: () => void; /** For the guide's buttons. */ onPart?: (at: string) => void; flash: (due?: boolean) => void;
}) {
  const whole = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), leaves = useRef<Leaf[]>([]), spot = useRef({ ch: place?.ch ?? 0, off: place?.off ?? 0 });
  const turns = useRef(0), queue = useRef<Promise<unknown>>(Promise.resolve()), waiting = useRef(0), anims = useRef<Animation[]>([]);
  const [foot, setFoot] = useState({ pct: place?.pct ?? 0, left: 0, early: false }), [open, setOpen] = useState<'' | 'bars' | 'look' | 'goto'>(''), [sure, setSure] = useState(false);
  const [marks, setMarks] = useState(() => loadMarks(book.id)), [tab, setTab] = useState<'toc' | 'marks'>('toc');
  const marksNow = useRef(marks); marksNow.current = marks; const setNow = useRef(settings); setNow.current = settings;

  const picked = useRef<Stretch | null>(null); // the words being chosen
  const paint = useCallback(() => leaves.current.forEach((l) => { const here = (all: Stretch[]) => all.flatMap((m) => partIn(m, l.ch) ?? []); l.mark(here(marksNow.current), here(picked.current ? [picked.current] : [])); }), []);
  const size = useCallback((l: Leaf) => { const e = box.current!, s = getComputedStyle(e); l.measure(e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), 48); }, []);
  /** Whether a page comes before the one the book begins on. */
  const start = useMemo(() => startOf(book), [book]), early = useCallback((l: Leaf) => !!start && (l.ch < start.ch || (l.ch === start.ch && l.page < l.pageOf(start.off))), [start]);
  const settled = useCallback((l: Leaf) => {
    const off = l.offset(), end = l.ch === book.chapters.length - 1 && l.page === l.pages - 1, pct = end ? 1 : through(book.chapters, l.ch, off);
    spot.current = { ch: l.ch, off }; setFoot({ pct, left: l.pages - 1 - l.page, early: early(l) }); onPlace({ ch: l.ch, off, pct });
  }, [book, early, onPlace]);

  /** Puts a page on the waiting sheet, then changes over the way an e-ink screen does. */
  const showOn = useCallback(async (ch: number, page: number | ((l: Leaf) => number), how: 'turn' | 'quick' | 'full' | 'still') => {
    const [front, back] = leaves.current; if (!front) return;
    anims.current.forEach((a) => a.finish()); anims.current = [];
    if (back.ch !== ch) { await back.fill(book, ch); size(back); }
    if (leaves.current[0] !== front) return;
    back.show(typeof page === 'number' ? page : page(back));
    leaves.current = [back, front]; back.el.inert = false; front.el.inert = true; back.el.style.zIndex = '1'; front.el.style.zIndex = '0';
    const every = setNow.current.refresh, full = how === 'full' || (how === 'turn' && every !== 'never' && (every === 'every' || turns.current + 1 >= FULL));
    turns.current = full || how === 'still' ? 0 : turns.current + 1; back.el.style.opacity = '1';
    if (calm() || how === 'still') front.el.style.opacity = '0';
    else if (full) { front.el.style.opacity = '0'; flash(how === 'turn'); }
    else {
      front.el.style.opacity = String(GHOST);
      if (how === 'turn') { const o: KeyframeAnimationOptions = { duration: 160, easing: 'steps(4, jump-start)' }; anims.current = [back.el.animate([{ opacity: 0 }, { opacity: 1 }], o), front.el.animate([{ opacity: 1 }, { opacity: GHOST }], o)]; }
    }
    paint(); settled(back);
  }, [book, flash, paint, settled, size]);

  // Choosing words to highlight. `ends` is where the two ends show on this page, and `held` is true while a finger is stretching it.
  const stretch = useRef({ words: [] as Piece[], fixed: { ch: 0, from: 0, end: 0, to: 0 } as Stretch, parked: null as { x: number; y: number } | null, turned: false, corner: 0, pull: 'b' as 'a' | 'b' });
  const [ends, setEnds] = useState<{ a: Piece | null; b: Piece | null; first: Piece; last: Piece; box: DOMRect; view: View } | null>(null), [held, setHeld] = useState(false), [soon, setSoon] = useState(0), [copied, setCopied] = useState('');
  const letGo = useCallback(() => { picked.current = null; clearTimeout(stretch.current.corner); stretch.current.corner = 0; setSoon(0); setEnds(null); setHeld(false); setCopied(''); paint(); }, [paint]);
  const take = useCallback((s: Stretch) => {
    const l = leaves.current[0]; if (!l) return;
    picked.current = s; paint(); setCopied('');
    const here = partIn(s, l.ch), all = here ? l.pieces(here) : []; if (!here || !all.length) { setEnds(null); return; } const first = all[0], last = all.at(-1)!, { words: on, fixed, pull } = stretch.current;
    // what the little window shows: the words either side of the end that is moving, which a thumb would cover
    const end = s.ch < fixed.ch || s.from < fixed.from && s.ch === fixed.ch ? 'a' : s.end > fixed.end || s.to > fixed.to ? 'b' : pull, edge = end === 'a' ? here.from : here.to, y = end === 'a' ? first : last, frame = whole.current!.getBoundingClientRect();
    const view = { end, ...l.around(edge, end), left: y.top - frame.top < 130 && (end === 'a' ? y.left : y.right) - frame.left > frame.width * .4 } as const;
    setEnds({ a: on[0].from <= here.from ? first : null, b: on.at(-1)!.to >= here.to ? last : null, first, last, box: frame, view }); // an end on another page has no handle here
  }, [paint]);

  const line = useCallback((job: () => Promise<unknown>) => { waiting.current++; queue.current = queue.current.then(job).catch(() => {}).finally(() => { waiting.current--; }); }, []);
  const turn = useCallback((n: number, quick: boolean) => {
    if (waiting.current > 8) return;
    letGo(); setOpen('');
    box.current?.classList.toggle('quick', quick && !calm());
    line(async () => {
      const l = leaves.current[0]; if (!l) return; const to = l.page + n;
      if (to >= l.pages) { if (l.ch < book.chapters.length - 1) await showOn(l.ch + 1, 0, quick ? 'quick' : 'turn'); }
      else if (to < 0) { if (l.ch) await showOn(l.ch - 1, (b) => b.pages - 1, quick ? 'quick' : 'turn'); }
      else await showOn(l.ch, to, quick ? 'quick' : 'turn');
    });
  }, [book, letGo, line, showOn]);
  const jump = useCallback((ch: number, off: number) => { setOpen(''); letGo(); line(() => showOn(ch, (l) => l.pageOf(off), 'full')); }, [letGo, line, showOn]);
  // the roller has stopped: redraw the page in full greys and clear what it left behind
  const settle = useCallback(() => { const e = box.current; if (!e?.classList.contains('quick')) return; line(async () => { e.classList.remove('quick'); if (leaves.current[1]) leaves.current[1].el.style.opacity = '0'; const due = turns.current >= FULL; if (due) turns.current = 0; flash(due); }); }, [flash, line]);
  useRoller({ turn, settle });

  // the sheets, laid out again whenever the text or the screen changes size
  useLayoutEffect(() => {
    const e = box.current!; leaves.current = [new Leaf(), new Leaf()]; e.append(leaves.current[1].el, leaves.current[0].el);
    return () => { leaves.current.forEach((l) => { l.clear(); l.el.remove(); }); leaves.current = []; };
  }, [book]);
  const asked = useRef(false); // while a slider moves, one waiting job is enough: it uses whatever the size is by then
  const relay = useCallback(() => { if (asked.current) return; asked.current = true; line(async () => {
    asked.current = false; letGo();
    const { ch, off } = spot.current, [front, back] = leaves.current; if (!front) return;
    const face = setNow.current.face === 'serif' ? 'Literata' : 'Atkinson'; await Promise.all(['', 'bold ', 'italic '].map((k) => document.fonts.load(`${k}16px ${face}`).catch(() => {}))); await front.fill(book, ch); size(front); if (back.ch >= 0) size(back);
    front.show(front.pageOf(off)); front.el.style.cssText = 'z-index:1;opacity:1'; back.el.style.cssText = 'z-index:0;opacity:0'; front.el.inert = false; back.el.inert = true; turns.current = 0;
    paint(); const pct = through(book.chapters, ch, off); setFoot({ pct: front.pages - 1 === front.page && ch === book.chapters.length - 1 ? 1 : pct, left: front.pages - 1 - front.page, early: early(front) });
  }); }, [book, early, letGo, line, paint, size]);
  useEffect(() => { relay(); }, [relay, settings.size, settings.face, settings.spacing]);
  useEffect(() => { let first = true; const o = new ResizeObserver(() => { if (first) { first = false; return; } relay(); }); o.observe(box.current!); return () => o.disconnect(); }, [relay]);
  useEffect(() => { paint(); saveMarks(book.id, marks); }, [marks, paint, book.id]);
  useEffect(() => { // earlier versions kept only the first 400 characters, so the rest is read from the book again
    if (marksNow.current.some((m) => m.text.length === 400)) setMarks((all) => all.map((m) => { const s = m.text.length === 400 ? Leaf.say(book, m) : ''; return s.replace(/\s+/g, ' ').startsWith(m.text) ? { ...m, text: s } : m; }));
  }, [book]);

  // choosing words that are highlighted already is how a highlight is taken off the page
  const again = ends && picked.current ? marks.find((m) => holds(m, picked.current!)) : undefined;
  const keep = () => { const s = picked.current; if (!s) return; setMarks(again ? marks.filter((m) => m !== again) : keepWith(marks, s, (all) => ({ ...all, text: Leaf.say(book, all), at: Date.now() }))); letGo(); };

  const copy = async () => {
    const s = picked.current; if (!s) return;
    const said = await navigator.clipboard.writeText(Leaf.say(book, s)).then(() => 'Copied', () => 'Not copied'); if (picked.current !== s) return;
    setCopied(said); setTimeout(() => { if (picked.current === s) letGo(); }, 900);
  };

  // touching the page: the top opens the menu, the left third goes back, the rest goes on. With the menu open, any of it closes the menu.
  const act = useRef({ tap: (_x: number, _y: number, _on: HTMLElement) => {}, swipe: (_dx: number, _dy: number) => {} });
  act.current = {
    tap: (x, y, on) => {
      if (start && on.closest('.skip')) { jump(start.ch, start.off); return; } // here and not on the button, so a swipe that begins on it still turns the page
      if (open) { setOpen(''); return; }
      const part = on.closest<HTMLElement>('[data-go]')?.dataset.go; if (part && onPart) { onPart(part); return; }
      const b = box.current!.getBoundingClientRect(), zone = on.closest<HTMLElement>('[data-zone]')?.dataset.zone;
      if (zone === 'menu' || (!zone && y - b.top < Math.max(96, b.height * .16))) setOpen('bars'); else turn(zone === 'back' || (!zone && x - b.left < b.width / 3) ? -1 : 1, false);
    },
    swipe: (dx, dy) => { if (open) { setOpen(''); return; } const n = flick(dx, dy, true); if (n) turn(n, false); },
  };
  useEffect(() => onTaps(whole.current!, { tap: (...a) => act.current.tap(...a), swipe: (...a) => act.current.swipe(...a), skip: `${SKIP}, .keep`, chosen: () => picked.current !== null }), []);
  // Holding a word chooses it. This comes after the taps, which ask first whether anything was chosen already.
  const choose = useRef({ touch: (_x: number, _y: number, _on: Element) => false as boolean | null, hold: (_x: number, _y: number) => false as boolean, slide: (_x: number, _y: number) => {}, rest: (_x: number, _y: number) => {} });
  choose.current = {
    touch: (x, y, on) => {
      if (!picked.current) return false; if (!ends) { letGo(); return false; }
      const far = (p: Piece | null, side: 'left' | 'right') => (p ? Math.hypot(p[side] - x, (p.top + p.bottom) / 2 - y) : Infinity), a = far(ends.a, 'left'), b = far(ends.b, 'right');
      // phones hand a touch that lands beside a button to that button, so a finger on the upper handle has to be told from one on the buttons over it
      const bar = on.closest('.keep')?.getBoundingClientRect(); if (bar && (Math.min(a, b) > 32 || (x >= bar.left && x <= bar.right && y >= bar.top && y <= bar.bottom))) return null;
      if (Math.min(a, b) > 32) { letGo(); return false; }
      const { ch, from, end, to } = picked.current; stretch.current.fixed = b <= a ? { ch, from, end: ch, to: from } : { ch: end, from: to, end, to }; stretch.current.parked = { x, y }; stretch.current.turned = false; stretch.current.pull = b <= a ? 'b' : 'a'; take(picked.current); setHeld(true); choose.current.rest(x, y); return true; // take hold of the nearer end
    },
    hold: (x, y) => {
      const l = leaves.current[0]; if (open || !l || waiting.current) return false;
      const s = stretch.current; s.words = l.words(); const w = nearest(s.words, x, y, 40); if (!w) return false;
      s.fixed = { ch: l.ch, from: w.from, end: l.ch, to: w.to }; s.parked = null; s.turned = false; s.pull = 'b'; setHeld(true); take(s.fixed); choose.current.rest(x, y); return true;
    },
    slide: (x, y) => {
      const s = stretch.current, l = leaves.current[0]; if (!l) return;
      if (s.parked && Math.hypot(x - s.parked.x, y - s.parked.y) < 14) { if (!s.turned) choose.current.rest(x, y); return; } // not until it moves again
      s.parked = null; s.turned = false; choose.current.rest(x, y);
      const w = nearest(s.words, x, y); if (!w) return; const next = unite(s.fixed, { ch: l.ch, from: w.from, end: l.ch, to: w.to }), was = picked.current; if (!was || !holds(was, next) || !holds(next, was)) take(next);
    },
    // Resting on the end of the last line, or in the corner under it, goes on to the next page. The start of the first line goes back one.
    rest: (x, y) => {
      const s = stretch.current, l = leaves.current[0], b = box.current!.getBoundingClientRect(); if (!l) return;
      const last = s.words.at(-1), first = s.words[0], way = x > Math.min(b.right - b.width * .3, last?.left ?? Infinity) && y > Math.min(b.bottom - 44, last?.top ?? Infinity) ? 1 : x < b.left + b.width * .3 && y < Math.max(b.top + 28, first ? (first.top + first.bottom) / 2 : 0) ? -1 : 0;
      let ch = l.ch, page = l.page + way; if (page < 0 || page >= l.pages) { do ch += way; while (book.chapters[ch] && !book.chapters[ch].chars); page = way > 0 ? 0 : Infinity; } // past the chapter, to the next with words in it
      if (!way || !book.chapters[ch]) { clearTimeout(s.corner); s.corner = 0; setSoon(0); return; }
      if (s.corner) return; setSoon(way);
      s.corner = window.setTimeout(() => line(async () => {
        if (!picked.current || !s.corner) return; await showOn(ch, (n) => Math.min(page, n.pages - 1), 'turn'); setSoon(0); s.corner = 0; if (!picked.current) return;
        s.words = leaves.current[0].words(); s.parked = { x, y }; s.turned = true; const w = way > 0 ? s.words[0] : s.words.at(-1); if (w) take(unite(s.fixed, { ch, from: w.from, end: ch, to: w.to }));
      }), REST);
    },
  };
  useEffect(() => onChoose(whole.current!, { touch: (...a) => choose.current.touch(...a), hold: (...a) => choose.current.hold(...a), slide: (...a) => choose.current.slide(...a), lift: () => { clearTimeout(stretch.current.corner); stretch.current.corner = 0; setSoon(0); setHeld(false); }, skip: `${SKIP}, .skip` }), []);
  // outside the screen counts as outside the menu. Asked on the way in, before a pressed button can be gone.
  useEffect(() => { if (!open) return; const out = (e: Event) => { if (!(e.target as Element).closest('.reader, .roller')) setOpen(''); }; addEventListener('click', out, true); addEventListener('touchend', out, true); return () => { removeEventListener('click', out, true); removeEventListener('touchend', out, true); }; }, [open]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key !== 'Escape' || e.defaultPrevented) return; if (picked.current) letGo(); else if (open) setOpen(''); else onClose(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open, onClose, letGo]);

  const here = book.toc.reduce((best, h, i) => (h.ch < spot.current.ch || (h.ch === spot.current.ch && h.off <= spot.current.off) ? i : best), -1);
  return (
    <section className="reader" ref={whole} aria-label={book.title} data-face={settings.face} style={{ '--text': `${settings.size}px`, '--lead': [1.35, 1.5, 1.68][settings.spacing] } as React.CSSProperties}>
      <div className="sheet" ref={box} />
      <div className="zones"><button data-zone="menu" aria-label="Menu" aria-expanded={open !== ''} /><button data-zone="back" aria-label="Previous page" /><button data-zone="next" aria-label="Next page" /></div>
      <footer className="foot"><span>{foot.pct >= 1 ? 'The end' : foot.left === 0 ? 'Last in chapter' : `${foot.left} left in chapter`}</span>{start && foot.early && <Button className="skip">Skip to {start.name}</Button>}<span>{percent(foot.pct)}</span></footer>
      {(open === 'bars' || open === 'look') && <header className="bar"><Button className="round" onClick={onClose} aria-label="Library"><Icon name="left" /></Button><h1>{book.title}</h1><Button onClick={() => { flash(); setSure(false); setOpen('goto'); }}><span className="word">Go to</span></Button><Button aria-pressed={open === 'look'} aria-label="Text and light" onClick={() => setOpen(open === 'look' ? 'bars' : 'look')}><span className="word aa">Aa</span></Button></header>}
      {open === 'look' && <Look settings={settings} change={change} />}
      {ends?.a && <i className="end" data-end="a" style={{ left: ends.a.left - ends.box.left, top: ends.a.top - ends.box.top, height: ends.a.bottom - ends.a.top }} />}
      {ends?.b && <i className="end" data-end="b" style={{ left: ends.b.right - ends.box.left, top: ends.b.top - ends.box.top, height: ends.b.bottom - ends.b.top }} />}
      {ends && held && <div className="peek" data-end={ends.view.end} data-side={ends.view.left ? 'left' : 'right'} aria-hidden="true"><span>{ends.view.before}</span><i /><span>{ends.view.after}</span>{soon !== 0 && <b>{soon > 0 ? 'Next page' : 'Page before'}</b>}</div>}
      {/* only out of sight while a finger is down: a touch that began on it would stop with it if it went */}
      {ends && <div className="keep" role="group" aria-label={leaves.current[0]?.say(partIn(picked.current!, leaves.current[0].ch)!)} style={{ ...beside(ends), visibility: held ? 'hidden' : undefined }}><Button onClick={keep}><span className="word">{again ? 'Remove' : 'Highlight'}</span></Button><Button onClick={copy}><span className="word" aria-live="polite">{copied || 'Copy'}</span></Button></div>}
      <Dialog.Root open={open === 'goto'} modal={false} disablePointerDismissal onOpenChange={(on, why) => { if (on || why.reason !== 'escape-key') return; why.event.preventDefault(); setOpen(''); }}><Dialog.Portal container={whole}><Dialog.Popup className="view over" aria-label="Go to"><Tabs.Root className="whole" value={tab} onValueChange={setTab}>
        <header className="bar"><Button className="round" onClick={() => { flash(); setOpen(''); }} aria-label="Back to the page"><Icon name="left" /></Button><Tabs.List className="tabs" activateOnFocus><Tabs.Tab value="toc">Contents</Tabs.Tab><Tabs.Tab value="marks">Highlights</Tabs.Tab></Tabs.List></header>
        <Tabs.Panel className="whole" value="toc"><Paged row={56} items={book.toc} start={here} empty={<p className="none">This book has no contents page.</p>} render={(h, i) => <Button className="line" aria-current={i === here || undefined} onClick={() => jump(h.ch, h.off)}><span>{h.title}</span><small>{percent(through(book.chapters, h.ch, h.off))}</small></Button>} /></Tabs.Panel>
        <Tabs.Panel className="whole" value="marks"><Marks marks={marks} go={(m) => jump(m.ch, m.from)} take={(m) => setMarks((all) => all.filter((o) => o !== m))} put={(m) => setMarks((all) => [...all, m].sort(starts))} /></Tabs.Panel>
        {onRemove && <div className="remove">{sure ? <><span>Its highlights go too.</span><Button onClick={() => setSure(false)}>Keep it</Button><Button className="solid" onClick={onRemove}>Remove</Button></> : <Button onClick={() => setSure(true)}>Remove from library</Button>}</div>}
      </Tabs.Root></Dialog.Popup></Dialog.Portal></Dialog.Root>
    </section>
  );
}
