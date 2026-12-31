// What this device remembers. Small things in localStorage, books in IndexedDB. Nothing leaves the browser.
import { CASE, readCase, type CaseStyle } from './case.ts';
import type { Stretch } from './choose.ts';
import type { Book } from './epub.ts';
import type { Place } from './shelf.ts';

export interface Settings { size: number; face: 'serif' | 'sans'; spacing: 0 | 1 | 2; light: number; warmth: number; page: 'auto' | 'paper' | 'black'; refresh: 'six' | 'every' | 'never'; case: CaseStyle }
export interface Mark extends Stretch { text: string; at: number }
/** Text sizes, in pixels. */
export const SIZE = [12, 24];
export const DEFAULTS: Settings = { size: 18, face: 'serif', spacing: 1, light: 18, warmth: 0, page: 'auto', refresh: 'six', case: CASE };

const get = <T,>(key: string, or: T): T => { try { const v = localStorage.getItem(`quire:${key}`); return v ? JSON.parse(v) as T : or; } catch { return or; } };
const put = (key: string, v: unknown) => { try { localStorage.setItem(`quire:${key}`, JSON.stringify(v)); } catch { /* storage is off or full */ } };
/** Sizes were once numbered 0 to 6. */
export const readSize = (v: unknown) => { if (typeof v !== 'number' || !Number.isFinite(v)) return DEFAULTS.size; const px = v < 7 ? [14, 16, 18, 20, 23, 27, 32][Math.max(0, Math.round(v))] ?? DEFAULTS.size : v; return Math.max(SIZE[0], Math.min(SIZE[1], px)); };
export function loadSettings(): Settings {
  const { shell, ...kept } = get<Partial<Settings> & { shell?: string }>('settings', {});
  // before cases could be made there were three, and the light began warmer
  if (!kept.case) { if (kept.warmth === 3) kept.warmth = 0; if (shell === 'fog' || shell === 'night') kept.case = { ...CASE, color: shell === 'fog' ? '#b9beb8' : '#2b3345' }; }
  return { ...DEFAULTS, ...kept, size: readSize(kept.size), case: readCase(kept.case) };
}
/** The photo on the case, already made small. False if there is no room for it. */
export const loadPicture = () => get<string>('case-picture', '');
export const savePicture = (p: string) => { try { localStorage.setItem('quire:case-picture', JSON.stringify(p)); return true; } catch { return false; } };
export const saveSettings = (s: Settings) => put('settings', s);
export const loadPlaces = () => get<Record<string, Place>>('places', {});
export const savePlaces = (p: Record<string, Place>) => put('places', p);
/** Without any kept twice by an earlier version, which also had none that ran on into another chapter. */
export const loadMarks = (id: string) => get<Mark[]>(`marks:${id}`, []).map((m) => ({ ...m, end: m.end ?? m.ch })).filter((m, i, all) => all.findIndex((o) => o.ch === m.ch && o.from === m.from && o.to === m.to) === i);
export const saveMarks = (id: string, m: Mark[]) => put(`marks:${id}`, m);
/** Which classic the shelf was given to start with. */
export const startedWith = () => get<unknown>('started', '');
export const setStarted = (id: string) => put('started', id);
/** How the reader looks, for the page to show before the app has loaded. */
export const saveShell = (s: unknown) => put('shell', s);
export const forget = (key: string) => { try { localStorage.removeItem(`quire:${key}`); } catch { /* storage is off */ } };

/** What the library shows of a book. Its text is read only when the book is opened. */
export type Listing = Pick<Book, 'id' | 'title' | 'author' | 'added' | 'cover' | 'inColor'>;
export const listing = ({ id, title, author, added, cover, inColor }: Book): Listing => ({ id, title, author, added, cover, inColor });

const db = () => new Promise<IDBDatabase>((done, fail) => {
  const r = indexedDB.open('quire:books', 2);
  r.onupgradeneeded = (e) => {
    if (e.oldVersion < 1) r.result.createObjectStore('books', { keyPath: 'id' });
    const list = r.result.createObjectStore('list', { keyPath: 'id' });
    // version 1 had no list, so make one from the books already here
    if (e.oldVersion === 1) { const walk = r.transaction!.objectStore('books').openCursor(); walk.onsuccess = () => { const at = walk.result; if (at) { list.put(listing(at.value as Book)); at.continue(); } }; }
  };
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
});
async function ask<T>(mode: IDBTransactionMode, what: (books: IDBObjectStore, list: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  try { return await new Promise<T>((done, fail) => { const t = d.transaction(['books', 'list'], mode), r = what(t.objectStore('books'), t.objectStore('list')); t.oncomplete = () => done(r.result as T); t.onerror = t.onabort = () => fail(t.error); }); } finally { d.close(); }
}
export const loadList = () => ask<Listing[]>('readonly', (_, list) => list.getAll()).catch(() => [] as Listing[]);
export const loadBook = (id: string) => ask<Book | undefined>('readonly', (books) => books.get(id)).catch(() => undefined);
export const saveBook = (b: Book) => ask('readwrite', (books, list) => { list.put(listing(b)); return books.put(b); });
export const dropBook = (id: string) => ask('readwrite', (books, list) => { list.delete(id); return books.delete(id); });
