// The shelf, and finding a free classic to put on it.

/** Where you are in a book. `pct` runs from 0 to 1. */
export interface Place { ch: number; off: number; pct: number; at: number }
export interface Held { id: string; title: string; author: string; added: number }
export interface Entry extends Held { pct: number | null; at: number }
export interface Classic { n: number; kind: string; title: string; author: string }

const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The same book added twice gets the same id, so it keeps its place and highlights. */
export const bookId = (b: { title: string; author: string }) => `${plain(b.title)}-${plain(b.author)}`.replace(/ /g, '-');
export const classicId = (n: number) => `pg-${n}`;

/** The last book you touched first, whether you read it or added it. */
export const buildShelf = (held: Held[], places: Record<string, Place>): Entry[] =>
  held.map(({ id, title, author, added }) => ({ id, title, author, added, pct: places[id]?.pct ?? null, at: places[id]?.at ?? 0 })).sort((a, b) => Math.max(b.at, b.added) - Math.max(a.at, a.added));

/** Every word has to start a word in the title or the author, in any order. */
export function findClassics(all: Classic[], query: string, kind = ''): Classic[] {
  const words = plain(query).split(' ').filter(Boolean);
  return all.filter((c) => { if (kind && c.kind !== kind) return false; const t = ` ${plain(`${c.title} ${c.author}`)}`; return words.every((w) => t.includes(` ${w}`)); });
}

export const percent = (p: number) => `${p >= .995 ? 100 : Math.floor(p * 100)}%`;
