import { Button } from '@base-ui/react/button';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Case, type Near } from './Case.tsx';
import type { CaseStyle } from './case.ts';
import type { Book } from './epub.ts';
import { Icon } from './icons.tsx';
import { later, piece } from './later.tsx';
import { markColors } from './light.ts';
import { Paged } from './Paged.tsx';
import { colorsOf, isBlack, shellOf } from './shell.ts';
import { Mark, ShelfBar } from './ShelfBar.tsx';
import { bookId, buildShelf, classicId, COUNT, GUIDE, percent, STARTER, type Classic, type Entry, type Place } from './shelf.ts';
import { holdStill } from './taps.ts';
import { dropBook, forget, listing, loadBook, loadList, loadPicture, loadPlaces, loadSettings, saveBook, savePicture, savePlaces, saveSettings, saveShell, setStarted, startedWith, type Listing, type Settings } from './store.ts';
import { keepUpToDate } from './update.ts';

// only the shelf loads with the page. The rest comes just after it, so it is there by the time you ask.
const Reader = later(async () => (await import('./Reader.tsx')).Reader), Classics = later(async () => (await import('./Classics.tsx')).Classics), Look = later(async () => (await import('./Look.tsx')).Look), Bench = later(async () => (await import('./Bench.tsx')).Bench);
const epub = piece(() => import('./epub.ts'));
const NOT_HERE = 'The book didn’t arrive. Check your connection and try again.';
/** `from` is the guide, if one of its buttons led here. */
type View = { at: 'shelf' } | { at: 'book'; id: string } | { at: 'classics' | 'look' | 'case'; from?: string };

const media = (q: string) => { const [on, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]); return on; };

/** A photo small enough to keep, since it only ever covers a phone. */
async function shrink(f: File): Promise<string> {
  const url = URL.createObjectURL(f), img = new Image(); img.src = url;
  try { await img.decode(); const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8); } finally { URL.revokeObjectURL(url); }
}

function Cover({ entry, art }: { entry: Entry; art?: string }) {
  return art ? <img className="cover" src={art} alt="" /> : <span className="cover plain" aria-hidden="true"><b>{entry.title}</b><i>{entry.author}</i></span>;
}

export default function App() {
  const [settings, setSettings] = useState(loadSettings), [books, setBooks] = useState<Listing[] | null>(null), [book, setBook] = useState<Book | null>(null), [places, setPlaces] = useState(loadPlaces);
  const [view, setView] = useState<View>(() => (history.state?.at ? history.state as View : { at: 'shelf' })), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [getting, setGetting] = useState(0), [picture, setPicture] = useState(loadPicture);
  const now = useRef<View['at']>(view.at), screen = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), held = useRef(new Map<string, Book>()), night = media('(prefers-color-scheme: dark)');

  /** A full refresh: the whole screen goes to black and back, which clears any ghosts. A black page isn't inverted on the way, since that would light up a dark room. `due` is for the sixth page in a book, the only time it happens if you want it rarely. */
  const often = useRef(settings.refresh); often.current = settings.refresh;
  const black = useRef(false); black.current = isBlack(settings, night);
  const flash = useCallback((due = false) => {
    if (often.current === 'never' || (often.current === 'six' && !due)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const e = screen.current; e?.getAnimations().forEach((a) => a.cancel());
    const first = black.current ? 'brightness(0)' : 'invert(1)';
    e?.animate([{ filter: first }, { filter: first, offset: .45 }, { filter: 'brightness(.25)', offset: .46 }, { filter: 'brightness(.25)', offset: .7 }, { filter: 'none', offset: .71 }, { filter: 'none' }], { duration: 230 });
  }, []);
  const go = useCallback((v: View, push = true) => { const same = v.at === 'case' || now.current === 'case'; setNote(''); now.current = v.at; if (push) history.pushState(v, ''); setView(v); if (!same) flash(); }, [flash]); // the screen shows the same thing while you see to its case
  const back = useCallback(() => { if (history.state?.at) history.back(); else go({ at: 'shelf' }, false); }, [go]);
  /** Back to the shelf because something didn't come. What didn't open leaves no step behind to go back to. */
  const giveUp = useCallback((why: string) => { history.replaceState({ at: 'shelf' }, ''); go({ at: 'shelf' }, false); setNote(why); }, [go]), lost = () => giveUp('That didn’t load. Check your connection and try again.');
  useEffect(() => { const f = (e: PopStateEvent) => go(e.state?.at ? e.state as View : { at: 'shelf' }, false); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, [go]);

  useEffect(holdStill, []);
  // A new version loads the page again. That can't be while it would lose something: a file being chosen or opened, a book on its way off the shelf, or a book or photo the browser couldn't keep.
  const adding = useRef(false), removing = useRef(0), kept = useRef<() => boolean>(() => true), updates = useRef<ReturnType<typeof keepUpToDate>>(null), from = useRef(view.at);
  kept.current = () => !adding.current && !removing.current && [...held.current.keys()].every((id) => id === GUIDE.id) && (!picture || loadPicture() === picture);
  useEffect(() => { const u = updates.current = keepUpToDate((leaving) => (now.current === 'shelf' || (leaving && now.current === 'book')) && kept.current()); return u.stop; }, []);
  useEffect(() => { const was = from.current; from.current = view.at; if (view.at === 'shelf' && was !== 'shelf' && was !== 'case' && !note) updates.current?.home(); }, [view.at, note]); // the case is still on its way back from being made
  // the books a shelf starts with are listed at once, and their text is fetched after
  const coming = useRef(new Map<string, Promise<Book | undefined>>()), dropped = useRef(new Set<string>());
  const fetchStock = useCallback((id: string) => {
    const s = [GUIDE, STARTER].find((b) => b.id === id); if (!s) return Promise.resolve(undefined);
    const get = async (): Promise<Book | undefined> => {
      try {
        const r = await fetch(s.file); if (!r.ok) throw new Error(String(r.status));
        const b: Book = { ...await (await epub()).readEpub(await r.arrayBuffer(), s === GUIDE), id, title: s.title, author: s.author, added: 0 }; if (dropped.current.has(id)) return undefined;
        held.current.set(id, b); if (s === GUIDE) return b; // it comes with the page, so it isn't kept
        try { await saveBook(b); setStarted(id); held.current.delete(id); if (dropped.current.has(id)) await dropBook(id); } catch { /* no room: it is held until you leave */ }
        setBooks((was) => (was ?? []).map((x) => (x.id === id && !x.cover ? listing(b) : x))); return b;
      } catch { coming.current.delete(id); return undefined; /* offline: it is tried again when it is opened */ }
    };
    if (!coming.current.has(id)) coming.current.set(id, get()); return coming.current.get(id)!;
  }, []);
  useEffect(() => {
    void (async () => {
      let kept = await loadList(); const first = startedWith() !== STARTER.id, here = kept.some((b) => b.id === STARTER.id) || held.current.has(STARTER.id);
      if (first) {
        if (here) setStarted(STARTER.id);
        // a different first book from an earlier version makes way, unless it was opened
        const old = kept.filter((b) => b.added === 0 && b.id !== STARTER.id && !loadPlaces()[b.id]); kept = kept.filter((b) => !old.includes(b)); await Promise.all(old.map((b) => dropBook(b.id).catch(() => {})));
      }
      const all = [...[GUIDE, ...first && !here ? [STARTER] : []].map(({ id, title, author }): Listing => ({ id, title, author, added: 0, cover: null, inColor: true })), ...kept];
      setBooks((was) => [...was ?? [], ...all.filter((b) => !was?.some((x) => x.id === b.id))]); // you may have added one already
      // with the shelf showing, get the rest
      await new Promise((done) => setTimeout(done, 60)); await Promise.all([Reader, Classics, Look, Bench].map((part) => part.load().catch(() => {}))); await Promise.all([fetchStock(GUIDE.id), first && !here ? fetchStock(STARTER.id) : null]);
      if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js').catch(() => {}); // from here on it opens without a connection
      // classics kept before there was color are read again, one at a time. Your own files aren't kept, so those stay grey until you add them again.
      for (const { id, title, author, added, inColor } of kept) {
        const n = /^pg-(\d+)$/.exec(id)?.[1]; if (inColor || !n) continue;
        try {
          const r = await fetch(`/books/${n}.epub`); if (!r.ok) continue;
          const b: Book = { ...await (await epub()).readEpub(await r.arrayBuffer()), id, title, author, added };
          if (!await loadBook(id)) continue; // removed in the meantime
          await saveBook(b); setBooks((was) => (was ?? []).map((x) => (x.id === id ? listing(b) : x)));
        } catch { /* offline, or no room: it is tried again next time */ }
      }
    })();
  }, [fetchStock]);
  // the text of the book being read: held if it can't be stored, otherwise read from storage
  const reading = view.at === 'book' ? view.id : view.at === 'case' ? view.from ?? '' : '', ready = books !== null;
  useEffect(() => {
    if (!reading || !ready || book?.id === reading) return;
    let left = false;
    void (async () => { const stock = reading === GUIDE.id || reading === STARTER.id, b = held.current.get(reading) ?? await loadBook(reading) ?? await fetchStock(reading); if (left) return; if (b) setBook(b); else giveUp(stock ? NOT_HERE : 'That book isn’t in this library any more.'); })();
    return () => { left = true; };
  }, [reading, ready, book, giveUp, fetchStock]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveShell(shellOf(settings)), [settings]);
  const colors = colorsOf(settings, night);
  useEffect(() => { const s = document.documentElement.style; s.setProperty('--paper', colors.paper); s.setProperty('--ink', colors.ink); }, [colors.paper, colors.ink]);
  const { mark, on } = markColors(settings.case.grip, colors);
  useEffect(() => { const s = document.documentElement.style; s.setProperty('--mark', mark); s.setProperty('--on-mark', on); }, [mark, on]);

  // On a phone the case runs to the edges, so what surrounds it takes its color. Not before it gets there, though, or its edge would be lost on the way.
  const making = view.at === 'case', [near, setNear] = useState<Near>('whole'), [apart, setApart] = useState(making), [bench, setBench] = useState(making);
  useLayoutEffect(() => { if (making) { setApart(true); setBench(true); return; } const near = setTimeout(() => setApart(false), 330), there = setTimeout(() => setBench(false), 650); return () => { clearTimeout(near); clearTimeout(there); }; }, [making]);
  const full = media('(max-width: 599px), (max-height: 500px)'), around = full && !apart ? settings.case.color : night ? '#101312' : '#d5dad7';
  useEffect(() => { document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', around)); document.documentElement.style.setProperty('--around', around); }, [around]);

  const art = useMemo(() => new Map((books ?? []).map((b) => [b.id, b.cover ? URL.createObjectURL(b.cover) : b.id === STARTER.id ? STARTER.art : ''])), [books]);
  useEffect(() => () => art.forEach((u) => u.startsWith('blob:') && URL.revokeObjectURL(u)), [art]);
  const shelf = useMemo(() => buildShelf(books ?? [], places), [books, places]);
  const change = useCallback((s: Partial<Settings>) => setSettings((was) => ({ ...was, ...s })), []);
  const onPlace = useCallback((p: Omit<Place, 'at'>) => { if (reading) setPlaces((was) => { const all = { ...was, [reading]: { ...p, at: Date.now() } }; savePlaces(all); return all; }); }, [reading]);

  const dress = useCallback((c: Partial<CaseStyle>) => setSettings((was) => ({ ...was, case: { ...was.case, ...c } })), []);
  const pickPicture = async (f: File) => { try { const p = await shrink(f); setPicture(p); dress({ pattern: 'picture' }); if (!savePicture(p)) setNote('This browser couldn’t keep the photo. It will be gone when you leave.'); } catch { setNote('That photo couldn’t be opened.'); } };

  /** Puts a book on the shelf and keeps it. Says so if the browser won't. */
  const keep = useCallback(async (book: Book) => {
    setBooks((b) => [listing(book), ...(b ?? []).filter((x) => x.id !== book.id)]); held.current.set(book.id, book); setBook(book);
    try { await saveBook(book); held.current.delete(book.id); void navigator.storage?.persist?.().catch(() => {}); return ''; } catch { return 'This browser couldn’t keep the book. It will be gone when you leave.'; }
  }, []);
  const add = useCallback(async (f: File | undefined) => {
    adding.current = !!f; if (!f) return; setBusy(true); setNote('Opening the book…');
    try { const made = await (await epub()).readEpub(await f.arrayBuffer()), id = bookId(made), lost = await keep({ ...made, id, added: Date.now() }); go({ at: 'book', id }); setNote(lost); }
    catch (e) { setNote(e instanceof Error && e.name === 'BookError' ? e.message : 'This book couldn’t be opened.'); } finally { adding.current = false; setBusy(false); if (file.current) file.current.value = ''; }
  }, [go, keep]);
  const classic = async (c: Classic) => {
    const id = classicId(c.n); if (books?.some((b) => b.id === id)) { go({ at: 'book', id }); return; }
    setNote(''); setGetting(c.n);
    try {
      const r = await fetch(`/books/${c.n}.epub`); if (!r.ok) throw new Error(String(r.status));
      const lost = await keep({ ...await (await epub()).readEpub(await r.arrayBuffer()), title: c.title, author: c.author, id, added: Date.now() });
      if (now.current === 'classics') go({ at: 'book', id }); // unless you went elsewhere while it came
      if (lost) setNote(lost);
    } catch { setNote(NOT_HERE); } finally { setGetting(0); }
  };
  const remove = (id: string) => {
    if (id === STARTER.id) { dropped.current.add(id); coming.current.delete(id); setStarted(id); }
    removing.current++; void dropBook(id).catch(() => {}).finally(() => { removing.current--; }); held.current.delete(id); setBook(null); forget(`marks:${id}`); back();
    setBooks((b) => (b ?? []).filter((x) => x.id !== id)); setPlaces((was) => { const { [id]: _, ...rest } = was; savePlaces(rest); return rest; });
  };
  useEffect(() => { const over = (e: DragEvent) => e.preventDefault(), drop = (e: DragEvent) => { e.preventDefault(); void add(e.dataTransfer?.files[0]); }; addEventListener('dragover', over); addEventListener('drop', drop); return () => { removeEventListener('dragover', over); removeEventListener('drop', drop); }; }, [add]);

  const open = (e: Entry) => go({ at: 'book', id: e.id });
  const title = (text: string) => <header className="bar"><Button className="round" onClick={back} aria-label={'from' in view && view.from ? 'Back to the guide' : 'Library'}><Icon name="left" /></Button><h1>{text}</h1></header>;

  const choose = () => { const e = file.current; if (!e) return; adding.current = true; e.addEventListener('cancel', () => { adding.current = false; }, { once: true }); e.click(); };
  const pick = <input ref={file} type="file" accept=".epub,application/epub+zip" hidden onChange={(e) => void add(e.target.files?.[0])} />;
  const last = shelf[0], asleep = <section className="view"><div className="wake"><Mark /></div></section>;
  return (<>
    <Case look={settings.case} picture={picture} away={making} near={near} home={making || view.at === 'shelf' ? undefined : () => go({ at: 'shelf' })} screen={screen}>
      {pick}
      {book && book.id === reading ? <Reader key={book.id} wait={asleep} lost={lost} book={book} place={places[book.id]} settings={settings} change={change} onPlace={onPlace} onClose={making ? () => {} : back} onRemove={book.id === GUIDE.id ? undefined : () => remove(book.id)} onPart={book.id === GUIDE.id ? (at) => go({ at: at as 'look', from: GUIDE.id }) : undefined} flash={flash} />
        : reading ? asleep
        : view.at === 'look' ? <section className="view">{title('Screen')}<Look lost={lost} settings={settings} change={change} reading={false} /></section>
        : view.at === 'classics' ? <section className="view">{title('Browse free classics')}<Classics lost={lost} screen={screen} has={(id) => !!books?.some((b) => b.id === id)} getting={getting} open={(c) => void classic(c)} /></section>
        : <section className="view shelf"><ShelfBar busy={busy} add={choose} go={(at) => go({ at })} />
          {!books && <div className="wake"><Mark /></div>}
          {books && last && <Paged row={76} items={[...shelf.slice(1), null]} leadHeight={204}
            lead={<Button className="now" onClick={() => open(last)}><Cover entry={last} art={art.get(last.id)} /><span><b>{last.title}</b><i>{last.author}</i>{last.pct !== null && last.at > 0 && <small>{percent(last.pct)} read</small>}<span className="button solid">{last.at ? 'Continue' : 'Start'}</span></span></Button>}
            render={(e) => !e ? <Button className="line" onClick={() => go({ at: 'classics' })}><span className="cover blank"><Icon name="search" /></span><span><b>Browse free classics</b><i>{COUNT} books</i></span><Icon name="right" /></Button> : <Button className="line" onClick={() => open(e)}><Cover entry={e} art={art.get(e.id)} /><span><b>{e.title}</b><i>{e.author}</i></span><small>{e.pct !== null ? percent(e.pct) : ''}</small></Button>} />}
        </section>}
      {note && view.at !== 'case' && <div className="notice" role="status"><p>{note}</p><div><Button onClick={() => setNote('')}>OK</Button></div></div>}
    </Case>
    {(making || bench) && <Bench lost={lost} open={making} style={settings.case} picture={picture} change={dress} look={setNear} note={note} pickPicture={(f) => void pickPicture(f)} done={back} />}
  </>);
}
