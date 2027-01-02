// Finding where a book really begins, past its title page, contents and preface. Few say so themselves, so it is read from the contents.
import type { Heading } from './epub.ts';
import { through } from './paging.ts';

const END = '(?![\\p{L}\\p{N}’\'])', numbered = (words: string, n: string) => new RegExp(`${words}${n}${END}`, 'iu'), BEFORE = '^[^\\p{L}\\p{N}]*';
const ONE = '(?:0?1|i|one|(?:the )?first)', TWO = '(?:0?2|ii|two|(?:the )?second)', PARTS = `${BEFORE}(part|book|act|letter|stave|canto) `;
/** "Chapter I", "CHAPTER THE FIRST", "Vol. I Chapter 1". */
const CHAPTER = numbered('\\bchapter ', ONE);
/** What may stand for a chapter: only a number, as in "I. The River Bank", or failing that "Part One" or "Act I". A second has to follow, since "I" is a word as well. */
const OTHERS = [[numbered(BEFORE, '(?:0?1|i|one)'), numbered(BEFORE, '(?:0?2|ii|two)')], [numbered(PARTS, ONE), numbered(PARTS, TWO)]];
/** Any further in, and it is more likely a story in a collection, or the notes at the back. A number alone says less, so it has to come sooner. */
const SOON = .2, SOONER = .1;

export interface Start { ch: number; off: number; /** What to call it, such as "chapter 1". */ name: string }
export function startOf({ toc, chapters }: { toc: Heading[]; chapters: { chars: number }[] }): Start | undefined {
  const within = (h: Heading, most: number) => through(chapters, h.ch, h.off) < most, named = toc.find((h) => CHAPTER.test(h.title));
  if (named) return within(named, SOON) ? { ch: named.ch, off: named.off, name: 'chapter 1' } : undefined;
  for (const [first, second] of OTHERS) {
    const i = toc.findIndex((h) => first.test(h.title)), h = toc[i]; if (!h || !toc.slice(i + 1).some((n) => second.test(n.title))) continue;
    return within(h, SOONER) ? { ch: h.ch, off: h.off, name: `${first.exec(h.title)![1]?.toLowerCase() ?? 'chapter'} 1` } : undefined;
  }
}
