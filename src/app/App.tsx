import { Button } from '@base-ui/react/button';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bench } from './Bench.tsx';
import { Case } from './Case.tsx';
import type { CaseStyle } from './case.ts';
import { Classics, COUNT } from './Classics.tsx';
import { EditCase, Icon } from './controls.tsx';
import { BookError, readEpub, type Book } from './epub.ts';
import { markColors, screenColors } from './light.ts';
import { Look } from './Look.tsx';
import { MARK, MARK_BOX } from './mark.ts';
import { Paged } from './Paged.tsx';
import { Reader } from './Reader.tsx';
import { bookId, buildShelf, classicId, percent, type Classic, type Entry, type Place } from './shelf.ts';
import { holdStill } from './taps.ts';
import { dropBook, forget, listing, loadBook, loadList, loadPicture, loadPlaces, loadSettings, saveBook, savePicture, savePlaces, saveSettings, setStarted, startedWith, type Listing, type Settings } from './store.ts';

/** Put on a new shelf once, and after that like any book you add, so it can be removed. */
const STARTER = { n: 11, title: 'Alice’s Adventures in Wonderland', author: 'Lewis Carroll' };
const GUIDE = 'guide.epub';
type View = { at: 'shelf' } | { at: 'book'; id: string } | { at: 'classics' } | { at: 'look' } | { at: 'case' };

const media = (q: string) => { const [on, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]); return on; };

const Mark = () => <svg className="logo" viewBox={MARK_BOX} shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MARK }} />;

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

  /** A full refresh: the whole screen goes to black and back, which clears any ghosts. `due` is for the sixth page in a book, the only time it happens if you want it rarely. */
  const often = useRef(settings.refresh); often.current = settings.refresh;
  const flash = useCallback((due = false) => {
    if (often.current === 'never' || (often.current === 'six' && !due)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const e = screen.current; e?.getAnimations().forEach((a) => a.cancel());
    e?.animate([{ filter: 'invert(1)' }, { filter: 'invert(1)', offset: .45 }, { filter: 'brightness(.25)', offset: .46 }, { filter: 'brightness(.25)', offset: .7 }, { filter: 'none', offset: .71 }, { filter: 'none' }], { duration: 230 });
  }, []);
  const go = useCallback((v: View, push = true) => { const same = v.at === 'case' || now.current === 'case'; setNote(''); now.current = v.at; if (push) history.pushState(v, ''); setView(v); if (!same) flash(); }, [flash]); // the screen shows the same thing while you see to its case
  const back = useCallback(() => { if (history.state?.at) history.back(); else go({ at: 'shelf' }, false); }, [go]);
  useEffect(() => { const f = (e: PopStateEvent) => go(e.state?.at ? e.state as View : { at: 'shelf' }, false); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, [go]);

  useEffect(holdStill, []);
  useEffect(() => {
    void (async () => {
      let kept = await loadList(); const first = startedWith() !== STARTER.n, id = classicId(STARTER.n), get = async (path: string) => { try { const r = await fetch(`/${path}`); return r.ok ? await readEpub(await r.arrayBuffer()) : null; } catch { return null; /* offline: the rest still opens */ } };
      const [guide, starter] = await Promise.all([get(GUIDE), first && !kept.some((b) => b.id === id) ? get(`books/${STARTER.n}.epub`) : null]), own: Book[] = [];
      if (guide) { own.push({ ...guide, id: GUIDE, added: 0 }); held.current.set(GUIDE, own[0]); }
      if (starter && !held.current.has(id) && !await loadBook(id)) { const b = { ...starter, title: STARTER.title, author: STARTER.author, id, added: 0 }; own.push(b); held.current.set(id, b); try { await saveBook(b); held.current.delete(id); } catch { /* no room: it is held until you leave */ } }
      if (first && (starter || kept.some((b) => b.id === id))) {
        setStarted(STARTER.n);
        // a different first book from an earlier version makes way, unless it was opened
        const old = kept.filter((b) => b.added === 0 && b.id !== id && !loadPlaces()[b.id]); kept = kept.filter((b) => !old.includes(b)); await Promise.all(old.map((b) => dropBook(b.id).catch(() => {})));
      }
      const all = [...own.map(listing), ...kept];
      setBooks((was) => [...(was ?? []).filter((x) => !all.some((b) => b.id === x.id)), ...all]); // you may have added one already
      // classics kept before there was color are read again, one at a time. Your own files aren't kept, so those stay grey until you add them again.
      for (const { id, title, author, added, inColor } of kept) {
        const n = /^pg-(\d+)$/.exec(id)?.[1]; if (inColor || !n) continue;
        try {
          const r = await fetch(`/books/${n}.epub`); if (!r.ok) continue;
          const b: Book = { ...await readEpub(await r.arrayBuffer()), id, title, author, added };
          if (!await loadBook(id)) continue; // removed in the meantime
          await saveBook(b); setBooks((was) => (was ?? []).map((x) => (x.id === id ? listing(b) : x)));
        } catch { /* offline, or no room: it is tried again next time */ }
      }
    })();
  }, [flash]);
  // the text of the book being read: held if it can't be stored, otherwise read from storage
  const reading = view.at === 'book' ? view.id : '', ready = books !== null;
  useEffect(() => {
    if (!reading || !ready || book?.id === reading) return;
    let left = false;
    void (async () => { const b = held.current.get(reading) ?? await loadBook(reading); if (left) return; if (b) setBook(b); else { go({ at: 'shelf' }, false); setNote('That book isn’t in this library any more.'); } })();
    return () => { left = true; };
  }, [reading, ready, book, go]);
  useEffect(() => saveSettings(settings), [settings]);
  const colors = screenColors({ light: settings.light, warmth: settings.warmth, black: settings.page === 'black' || (settings.page === 'auto' && night), room: night ? 'night' : 'day' });
  useEffect(() => { const s = document.documentElement.style; s.setProperty('--paper', colors.paper); s.setProperty('--ink', colors.ink); }, [colors.paper, colors.ink]);
  const { mark, on } = markColors(settings.case.grip, colors);
  useEffect(() => { const s = document.documentElement.style; s.setProperty('--mark', mark); s.setProperty('--on-mark', on); }, [mark, on]);

  // On a phone the case runs to the edges, so what surrounds it takes its color. Not before it gets there, though, or its edge would be lost on the way.
  const making = view.at === 'case', [apart, setApart] = useState(making), [bench, setBench] = useState(making);
  useLayoutEffect(() => { if (making) { setApart(true); setBench(true); return; } const near = setTimeout(() => setApart(false), 330), there = setTimeout(() => setBench(false), 650); return () => { clearTimeout(near); clearTimeout(there); }; }, [making]);
  const full = media('(max-width: 599px), (max-height: 500px)'), around = full && !apart ? settings.case.color : night ? '#101312' : '#d5dad7';
  useEffect(() => { document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', around)); document.documentElement.style.setProperty('--around', around); }, [around]);

  const art = useMemo(() => new Map((books ?? []).map((b) => [b.id, b.cover ? URL.createObjectURL(b.cover) : ''])), [books]);
  useEffect(() => () => art.forEach((u) => u && URL.revokeObjectURL(u)), [art]);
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
    if (!f) return; setBusy(true); setNote('Opening the book…');
    try { const made = await readEpub(await f.arrayBuffer()), id = bookId(made), lost = await keep({ ...made, id, added: Date.now() }); go({ at: 'book', id }); setNote(lost); }
    catch (e) { setNote(e instanceof BookError ? e.message : 'This book couldn’t be opened.'); } finally { setBusy(false); if (file.current) file.current.value = ''; }
  }, [go, keep]);
  const classic = async (c: Classic) => {
    const id = classicId(c.n); if (books?.some((b) => b.id === id)) { go({ at: 'book', id }); return; }
    setNote(''); setGetting(c.n);
    try {
      const r = await fetch(`/books/${c.n}.epub`); if (!r.ok) throw new Error(String(r.status));
      const lost = await keep({ ...await readEpub(await r.arrayBuffer()), title: c.title, author: c.author, id, added: Date.now() });
      if (now.current === 'classics') go({ at: 'book', id }); // unless you went elsewhere while it came
      if (lost) setNote(lost);
    } catch { setNote('The book didn’t arrive. Check your connection and try again.'); } finally { setGetting(0); }
  };
  const remove = (id: string) => {
    void dropBook(id).catch(() => {}); held.current.delete(id); setBook(null); forget(`marks:${id}`); back();
    setBooks((b) => (b ?? []).filter((x) => x.id !== id)); setPlaces((was) => { const { [id]: _, ...rest } = was; savePlaces(rest); return rest; });
  };
  useEffect(() => { const over = (e: DragEvent) => e.preventDefault(), drop = (e: DragEvent) => { e.preventDefault(); void add(e.dataTransfer?.files[0]); }; addEventListener('dragover', over); addEventListener('drop', drop); return () => { removeEventListener('dragover', over); removeEventListener('drop', drop); }; }, [add]);

  const open = (e: Entry) => go({ at: 'book', id: e.id });
  const title = (text: string) => <header className="bar"><Button className="round" onClick={back} aria-label="Library"><Icon name="left" /></Button><h1>{text}</h1></header>;

  const pick = <input ref={file} type="file" accept=".epub,application/epub+zip" hidden onChange={(e) => void add(e.target.files?.[0])} />;
  const last = shelf[0];
  return (<>
    <Case look={settings.case} picture={picture} away={making} home={making || view.at === 'shelf' ? undefined : () => go({ at: 'shelf' })} screen={screen}>
      {pick}
      {book && book.id === reading ? <Reader key={book.id} book={book} place={places[book.id]} settings={settings} change={change} onPlace={onPlace} onClose={back} onRemove={book.id === GUIDE ? undefined : () => remove(book.id)} flash={flash} />
        : reading ? <section className="view"><div className="wake"><Mark /></div></section>
        : view.at === 'look' ? <section className="view">{title('Screen')}<Look settings={settings} change={change} reading={false} /></section>
        : view.at === 'classics' ? <section className="view">{title('Browse free classics')}<Classics screen={screen} has={(id) => !!books?.some((b) => b.id === id)} getting={getting} open={(c) => void classic(c)} /></section>
        : <section className="view shelf"><header className="bar"><h1 className="name" aria-label="Quire"><Mark /></h1><Button className="round" aria-label="Add a book from a file" title="Add a book from a file" disabled={busy} onClick={() => file.current?.click()}><Icon name="plus" /></Button><Button className="round" aria-label="Screen" title="Screen" onClick={() => go({ at: 'look' })}><Icon name="sun" /></Button><Button id="to-case" className="round" aria-label="Edit your case" title="Edit your case" onClick={() => go({ at: 'case' })}><EditCase /></Button><Button className="browse" onClick={() => go({ at: 'classics' })}><span className="word">Browse</span></Button></header>
          {!books && <div className="wake"><Mark /></div>}
          {books && last && <Paged row={76} items={[...shelf.slice(1), null]} leadHeight={204}
            lead={<Button className="now" onClick={() => open(last)}><Cover entry={last} art={art.get(last.id)} /><span><b>{last.title}</b><i>{last.author}</i>{last.pct !== null && last.at > 0 && <small>{percent(last.pct)} read</small>}<span className="button solid">{last.at ? 'Continue' : 'Start'}</span></span></Button>}
            render={(e) => !e ? <Button className="line" onClick={() => go({ at: 'classics' })}><span className="cover blank"><Icon name="search" /></span><span><b>Browse free classics</b><i>{COUNT} books</i></span><Icon name="right" /></Button> : <Button className="line" onClick={() => open(e)}><Cover entry={e} art={art.get(e.id)} /><span><b>{e.title}</b><i>{e.author}</i></span><small>{e.pct !== null ? percent(e.pct) : ''}</small></Button>} />}
        </section>}
      {note && view.at !== 'case' && <div className="notice" role="status"><p>{note}</p><div><Button onClick={() => setNote('')}>OK</Button></div></div>}
    </Case>
    {(making || bench) && <Bench open={making} style={settings.case} picture={picture} change={dress} note={note} pickPicture={(f) => void pickPicture(f)} done={back} />}
  </>);
}
