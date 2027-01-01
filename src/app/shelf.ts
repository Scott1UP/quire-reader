// The shelf, and finding a free classic to put on it.

/** Where you are in a book. `pct` runs from 0 to 1. */
export interface Place { ch: number; off: number; pct: number; at: number }
export interface Held { id: string; title: string; author: string; added: number }
export interface Entry extends Held { pct: number | null; at: number }
export interface Classic { n: number; kind: string; title: string; author: string; added?: number }

const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The same book added twice gets the same id, so it keeps its place and highlights. */
export const bookId = (b: { title: string; author: string }) => `${plain(b.title)}-${plain(b.author)}`.replace(/ /g, '-');
export const classicId = (n: number) => `pg-${n}`;
/** How many classics there are, so the shelf can say so without loading the list. A test keeps it right. */
export const COUNT = 285;

/** What a shelf starts with. The guide is always there. The classic is put on a new shelf once, and after that is like any book you add, so it can be removed. */
export const GUIDE = { id: 'guide.epub', file: '/guide.epub', art: '', title: 'Getting to Know Quire', author: 'Read this first' };
export const STARTER = { id: classicId(11), file: '/books/11.epub', art: '/starter.webp', title: 'Alice’s Adventures in Wonderland', author: 'Lewis Carroll' };

/** The last book you touched first, whether you read it or added it. */
export const buildShelf = (held: Held[], places: Record<string, Place>): Entry[] =>
  held.map(({ id, title, author, added }) => ({ id, title, author, added, pct: places[id]?.pct ?? null, at: places[id]?.at ?? 0 })).sort((a, b) => Math.max(b.at, b.added) - Math.max(a.at, a.added));

/** The last year books were added in. */
export const newest = (all: Classic[]) => Math.max(...all.map((c) => c.added ?? 0));

/** Every word has to start a word in the title or the author, in any order. `kind` is a genre, or the year books were added. */
export function findClassics(all: Classic[], query: string, kind = ''): Classic[] {
  const words = plain(query).split(' ').filter(Boolean);
  return all.filter((c) => { if (kind && c.kind !== kind && `${c.added}` !== kind) return false; const t = ` ${plain(`${c.title} ${c.author}`)}`; return words.every((w) => t.includes(` ${w}`)); });
}

export const percent = (p: number) => `${p >= .995 ? 100 : Math.floor(p * 100)}%`;
