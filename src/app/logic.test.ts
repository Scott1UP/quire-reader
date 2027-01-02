import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { zip } from '../../tools/books.mjs';
import { CLOTHS, readCase, ROLLERS } from './case.ts';
import { keepWith, nearest, partIn, wordsIn, type Stretch } from './choose.ts';
import { resolve } from './epub.ts';
import { contrast, markColors, screenColors, toInk } from './light.ts';
import { flow, pageAt, pagesOf, pageWith, through } from './paging.ts';
import { bookId, buildShelf, classicId, COUNT, findClassics, newest, STARTER, type Classic } from './shelf.ts';
import { seen, Stroke, wheel, WIDE } from './roller.ts';
import { LAUNCH } from './launch.ts';
import { notched, snap } from './snap.ts';
import { readSize, SIZE } from './store.ts';
import { holed, setLines, spread, TIGHT, weakness, type Row } from './rag.ts';
import { startOf } from './start.ts';
import { openZip } from './zip.ts';

const day = 864e5, now = Date.now(), classics: Classic[] = JSON.parse(readFileSync(new URL('./classics.json', import.meta.url), 'utf8'));
const held = (id: string, added = 1) => ({ id, title: id, author: '', added });

test('the last book you touched is first', () => {
  const at = (t: number) => ({ ch: 0, off: 0, pct: .4, at: t }), ids = buildShelf([held('old'), held('read'), held('new', now - day)], { read: at(now), old: at(now - 3 * day) }).map((e) => e.id);
  assert.deepEqual(ids, ['read', 'new', 'old']); assert.equal(buildShelf([held('x')], {})[0].pct, null);
});
test('the same file added twice is one book', () => assert.equal(bookId({ title: 'The Long Tide: A Novel', author: 'Ana Reyes' }), bookId({ title: 'The long tide  a novel', author: 'Ana Reyes' })));
test('a classic is found by any of its words', () => {
  const names = (q: string) => findClassics(classics, q).map((c) => c.title);
  assert.deepEqual(names('wells time'), ['Tales of Space and Time', 'The Time Machine']); assert.deepEqual(names('bronte jane'), ['Jane Eyre']); assert.ok(names('Alices adv').includes('Alice’s Adventures in Wonderland'));
  assert.equal(names('').length, classics.length); assert.deepEqual(names('zzz'), []); assert.ok(findClassics(classics, 'verne', 'Science fiction').every((c) => c.kind === 'Science fiction'));
  const year = newest(classics), fresh = findClassics(classics, '', `${year}`); assert.ok(year >= 2027 && fresh.length && fresh.length < 40 && fresh.every((c) => c.added === year)); assert.deepEqual(findClassics(classics, 'milne', `${year}`).map((c) => c.title), year === 2027 ? ['The Red House Mystery'] : []);
});
test('every classic has its file, and every file its place in the list', () => {
  const files = readdirSync(new URL('../../public/books', import.meta.url)).sort(), listed = classics.map((c) => `${c.n}.epub`).sort();
  assert.deepEqual(files, listed); assert.equal(COUNT, classics.length); assert.ok(classics.some((c) => classicId(c.n) === STARTER.id && c.title === STARTER.title && c.author === STARTER.author)); assert.equal(new Set(classics.map((c) => c.n)).size, classics.length); assert.ok(classics.every((c) => c.title && c.author));
});
test('lists split into pages without losing anything', () => {
  for (const [n, a, b] of [[0, 4, 6], [3, 4, 6], [25, 4, 6], [5, 0, 0]]) { const p = pagesOf(n, a, b); assert.equal(p[0].from, 0); assert.equal(p.at(-1)!.to, n); p.slice(1).forEach((q, i) => assert.equal(q.from, p[i].to)); }
});
test('a first page with no room for the list is still a page', () => { const p = pagesOf(5, 0, 3); assert.equal(pageWith(p, -1), 0); assert.equal(pageWith(p, 0), 1); assert.equal(pageWith(p, 4), 2); });
test('rows of different heights fill pages, and only a long one goes on over the page', () => {
  assert.deepEqual(flow([4, 1, 4], 250, 22, 34, 4), [[{ item: 0, from: 0, to: 4 }, { item: 1, from: 0, to: 1 }], [{ item: 2, from: 0, to: 4 }]]);
  const p = flow([1, 40, 2], 400, 22, 34, 4), long = p.flat().filter((r) => r.item === 1); assert.equal(p[0].length, 2); assert.equal(long[0].from, 0); assert.equal(long.at(-1)!.to, 40); long.slice(1).forEach((r, i) => assert.equal(r.from, long[i].to)); p.forEach((q) => assert.ok(q.reduce((h, r) => h + 34 + (r.to - r.from) * 22, 0) <= 400));
  assert.equal(pageAt(p, { item: 1, from: long[1].from }), 1); assert.equal(pageAt(flow([1, 4, 2], 400, 22, 34, 4), { item: 1, from: 30 }), 0); assert.deepEqual(flow([], 400, 22, 34, 4), [[]]); assert.equal(pageAt([[]], { item: 0, from: 0 }), 0); assert.equal(flow([3, 3], 0, 22, 34, 4).flat().at(-1)!.to, 3);
});
test('highlights that overlap become one, across chapters too', () => {
  const s = (ch: number, from: number, end: number, to: number): Stretch => ({ ch, from, end, to }), keep = (all: Stretch[], n: Stretch) => keepWith(all, n, (x) => x);
  assert.deepEqual(keep([s(1, 0, 1, 10)], s(1, 5, 1, 20)), [s(1, 0, 1, 20)]); assert.deepEqual(keep([s(1, 0, 1, 10)], s(1, 10, 1, 20)), [s(1, 0, 1, 10), s(1, 10, 1, 20)]); assert.deepEqual(keep([s(2, 50, 2, 60), s(1, 0, 1, 10)], s(1, 90, 2, 55)), [s(1, 0, 1, 10), s(1, 90, 2, 60)]);
  assert.deepEqual([0, 1, 2, 3, 4].map((ch) => partIn(s(1, 5, 3, 9), ch)), [null, { from: 5, to: Infinity }, { from: -Infinity, to: Infinity }, { from: -Infinity, to: 9 }, null]);
});
test('how far through a book you are', () => {
  const c = [{ chars: 0 }, { chars: 300 }, { chars: 700 }]; assert.equal(through(c, 2, 200), .5); assert.equal(through(c, 0, 0), 0); assert.equal(through([], 0, 0), 0);
});
test('a book begins at its first chapter, whatever that is called, or nowhere if it cannot be told', () => {
  const chapters = Array.from({ length: 20 }, () => ({ chars: 100 })), of = (...titles: string[]) => startOf({ chapters, toc: titles.map((title, i) => ({ title, ch: 0, off: i })) });
  for (const one of ['CHAPTER I. Down the Rabbit-Hole', 'Chapter 1', 'CHAPTER THE FIRST', 'Chapter One', 'VOL. I CHAPTER I - SHIPWRECK']) assert.deepEqual(of('Title', 'Contents', 'PREFACE', one, 'CHAPTER II'), { ch: 0, off: 3, name: 'chapter 1' }, one);
  assert.equal(of('Contents', 'BOOK I', 'I. The Robe', 'II. The Mill')?.off, 2); assert.equal(of('Contents', 'ACT I', 'ACT II')?.name, 'act 1'); assert.equal(of('STAVE ONE', 'STAVE TWO')?.name, 'stave 1');
  for (const none of [['I Sing the Body', 'To You'], ['I’ll Come to You', 'II'], ['Chapter IV', 'Chapter 10'], ['The Sisters', 'Araby'], []]) assert.equal(of(...none), undefined, none.join());
  const late = (title: string, ch: number) => startOf({ chapters, toc: [{ title, ch, off: 0 }, { title: 'II', ch, off: 9 }] }); // a story in a collection, or the notes at the back
  assert.ok(late('Chapter I', 3) && !late('Chapter I', 4) && late('I', 1) && !late('I', 2));
});
test('the lines of a paragraph end close together, none is a word alone, and nothing is stretched past its limit', () => {
  const words = 'She left the studio with a box of letters, and the keys to the house on the hill. Nobody had asked her for them, and she did not say where she was going, or for how long, until the train had already begun to move.'.split(' '), em = 18, space = 4.5;
  const row: Row = { left: [], right: [], gaps: [], chars: [], weak: [] }; let x = 0, at = 0;
  words.forEach((w, i) => { row.left.push(x); x += w.length * 8; row.right.push(x); x += space; row.gaps.push(i); row.chars.push(at); at += w.length + 1; row.weak.push(words[i + 1] ? weakness(w, words[i + 1]) : 0); });
  for (const wide of [255, 315, 456]) {
    const lines = setLines(row, wide, 0, space, em)!, last = lines.at(-1)!;
    assert.deepEqual(lines.map((l) => l.from), [0, ...lines.slice(0, -1).map((l) => l.to)]); assert.equal(last.to, words.length); // every word, once, in order
    assert.ok(last.to - last.from > 1, `${wide}: a word alone`); assert.ok(lines.every((l) => l.end <= 100.01 && l.give <= 1 && l.give >= TIGHT)); assert.ok(spread(lines) < 16, `${wide}: ${spread(lines)}`);
    assert.ok(!holed(lines)); assert.ok(lines.slice(0, -1).filter((l) => /^(a|the)$/.test(words[l.to - 1])).length < 2, `${wide}: ends on a or the`); // one is allowed, if every other choice is worse
  }
  assert.equal(setLines(row, 40, 0, space, em), null); // a word wider than the column is left to the browser
  const ends = (...all: number[]) => all.map((end) => ({ from: 0, to: 1, give: 0, end })); assert.ok(holed(ends(66, 98, 40)) && !holed(ends(90, 98, 40)) && !holed(ends(66, 40))); // two lines are only ever uneven to keep a word from being alone
  assert.ok(weakness('the', 'house') > weakness('of', 'letters') && weakness('of', 'letters') > weakness('box', 'of') && weakness('hill', '—') > 100 && weakness('Mr.', 'Darcy') === 60);
});
test('text is readable at every light, warmth and page color', () => {
  for (const room of ['day', 'night'] as const) for (const black of [true, false]) for (let light = 0; light <= 24; light += 4) for (let warmth = 0; warmth <= 24; warmth += 6) { const c = screenColors({ light, warmth, black, room }), r = contrast(c.paper, c.ink); assert.ok(r >= 5, `${room} ${black} ${light} ${warmth}: ${r}`); }
});
test('pictures come out in sixteen steps of each color, as bright as they were, and greys stay grey', () => {
  const w = 32, d = new Uint8ClampedArray(w * w * 4).fill(255); for (let i = 0; i < w * w; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 100;
  toInk(d, w, w); let sum = 0; for (let i = 0; i < w * w; i++) { assert.equal(d[i * 4] % 17, 0); assert.ok(d[i * 4] === d[i * 4 + 1] && d[i * 4] === d[i * 4 + 2]); sum += d[i * 4]; } assert.ok(Math.abs(sum / (w * w) - 100) < 3);
  const red = new Uint8ClampedArray(w * w * 4); for (let i = 0; i < w * w; i++) red.set([200, 40, 90, 255], i * 4); toInk(red, w, w);
  [200, 40, 90].forEach((want, c) => { let all = 0; for (let i = 0; i < w * w; i++) all += red[i * 4 + c]; assert.ok(Math.abs(all / (w * w) - want) < 3); });
});
test('files come out of a zip, packed or not', async () => {
  const b = zip([['a.txt', 'plain', true], ['b/é.txt', 'packed '.repeat(50)]]), z = openZip(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
  assert.equal(await z.text('a.txt'), 'plain'); assert.equal(await z.text('b/é.txt'), 'packed '.repeat(50)); assert.equal(await z.text('c'), null); assert.throws(() => openZip(new ArrayBuffer(40)));
});
test('a file that unpacks to far more than it says is stopped', async () => {
  const b = zip([['a.txt', ' '.repeat(3e6)], ['b.txt', 'fine']]); for (let i = 0; i < b.length - 4; i++) { if (b.readUInt32LE(i) === 3e6) b.writeUInt32LE(9, i); }
  const at = (most: number) => openZip(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, most); await assert.rejects(at(1e6).text('a.txt'), /too big/); assert.equal((await at(4e6).text('a.txt'))?.length, 3e6); assert.equal(await at(1e6).text('b.txt'), 'fine');
  const twice = at(4e6); await twice.text('a.txt'); await assert.rejects(twice.text('a.txt'), /too big/); // it counts for the whole book
});
test('links inside a book', () => { assert.equal(resolve('OEBPS/Text/one.xhtml', '../Images/a%20b.png'), 'OEBPS/Images/a b.png'); assert.equal(resolve('a/b.xhtml', '#x'), 'a/b.xhtml'); assert.equal(resolve('a/b.xhtml', '/c.png'), 'c.png'); });
test('the roller is a wheel: its texture draws together at the ends and stay on it', () => {
  assert.ok(seen(7) - seen(0) > 1.7 * (seen(64) - seen(57)));
  for (const kind of ROLLERS) for (let at = -50; at < 50; at += 3.7) for (const d of wheel(kind, at)) { const xs = [...d.matchAll(/M(-?[\d.]+) /g)].map((m) => +m[1]); assert.ok(xs.length > 4 && xs.every((x) => x >= -4 && x <= WIDE + 2), `${kind} ${at}`); }
});
test('one stroke of the roller is one page, unless it is fast', () => {
  // a thumb speeds up and slows down again: `far` pixels in `ms`
  const swipe = (far: number, ms: number, s = new Stroke(0, 0), x0 = 0, t0 = 0) => { let n = 0; for (let t = 16; t < ms + 16; t += 16) { const k = Math.min(1, t / ms); n += s.move(x0 + far * (k * k * (3 - 2 * k)), t0 + t); } return n + s.end(x0 + far); };
  for (const [far, ms] of [[24, 120], [52, 120], [52, 300], [80, 160], [80, 250], [110, 220], [110, 600], [200, 900], [15, 100]]) { assert.equal(swipe(far, ms), 1, `${far}px in ${ms}ms`); assert.equal(swipe(-far, ms), -1); }
  assert.equal(swipe(8, 100), 0); assert.ok(swipe(150, 90) >= 3); assert.ok(swipe(-250, 120) <= -5); assert.ok(swipe(250, 120) > swipe(130, 90));
  const s = new Stroke(0, 0); assert.equal(swipe(60, 250, s), 1); assert.equal(swipe(0, 300, s, 60, 260), 0); assert.equal(swipe(40, 250, s, 60, 600), 1); assert.equal(swipe(-40, 250, s, 100, 860), -1); // a pause and a pull back each start again
});
test('a roller kept by an earlier version becomes the nearest one there is now', () => { assert.deepEqual(['ridged', 'beaded', 'banded', 'diamond', 'constructor', undefined].map((roller) => readCase({ roller }).roller), ['milled', 'dotted', 'ribbed', 'diamond', 'milled', 'milled']); });
test('a slider lands on a notch when near one, and stays put otherwise', () => {
  const at = notched(SIZE, 5); assert.deepEqual(at, [12, 15, 18, 21, 24]);
  assert.equal(snap(20.5, at, SIZE, .5), 21); assert.equal(snap(15.5, at, SIZE, .5), 15); assert.equal(snap(20, at, SIZE, .5), 20); assert.equal(snap(16.5, at, SIZE, .5), 16.5); assert.equal(snap(23.5, at, SIZE, .5), 24);
});
test('a text size kept by an earlier version still means the same', () => {
  assert.deepEqual([0, 3, 4, 6].map(readSize), [14, 20, 23, 24]); assert.deepEqual([12, 18.5, 32, 90, undefined, 'big'].map(readSize), [12, 18.5, 24, 24, 18, 18]);
});
test('words are whole, and never run from one paragraph into the next', () => {
  const text = 'The end.Now “well-known”—he said', all = wordsIn(text, [8]).map((w) => text.slice(w.from, w.to)); assert.deepEqual(all, ['The', 'end.', 'Now', '“well-known”—', 'he', 'said']);
});
test('a finger in the margin means the end of that line', () => {
  const row = (y: number, from: number) => [0, 1, 2].map((i) => ({ from: from + i * 5, to: from + i * 5 + 4, left: 40 + i * 50, right: 80 + i * 50, top: y, bottom: y + 20 })), all = [...row(100, 0), ...row(130, 20)];
  assert.equal(nearest(all, 0, 110)!.from, 0); assert.equal(nearest(all, 400, 110)!.from, 10); assert.equal(nearest(all, 400, 900)!.from, 30); assert.equal(nearest(all, 0, 137)!.from, 20); assert.equal(nearest(all, 60, 300, 40), null); assert.equal(nearest([], 0, 0), null);
});
test('a highlight can be read, whatever the color of the roller and the light', () => {
  for (const grip of [...CLOTHS.map(([, c]) => c), '#000000', '#ffffff', '#808080', '#e8590c', '#0000ff', '#ffff00']) for (const room of ['day', 'night'] as const) for (const black of [true, false]) for (const light of [0, 12, 24]) for (const warmth of [0, 24]) {
    const page = screenColors({ light, warmth, black, room }), { mark, on } = markColors(grip, page); assert.ok(on === page.ink || on === page.paper); assert.ok(contrast(mark, on) >= Math.min(4.5, contrast(page.paper, page.ink) * .58), `${grip} ${room} ${black} ${light} ${warmth}: ${contrast(mark, on)}`); assert.notEqual(mark, page.paper);
  }
  const day = screenColors({ light: 24, warmth: 0, black: false, room: 'day' }); for (const dark of ['#000000', '#222625', '#1f2f66']) { const m = markColors(dark, day); assert.ok(contrast(m.mark, '#000000') > contrast(dark, '#000000'), dark); assert.equal(m.on, day.paper); } assert.equal(markColors('#f7b7d2', day).on, day.ink);
});

/** The width and height of a PNG or JPEG, read from the file. */
function sizeOf(path: string): string {
  const f = readFileSync(new URL(`../../public${path}`, import.meta.url)); if (f.readUInt32BE(0) === 0x89504e47) return `${f.readUInt32BE(16)}x${f.readUInt32BE(20)}`;
  for (let i = 2; i < f.length; i += 2 + f.readUInt16BE(i + 2)) if (f[i + 1] >= 0xc0 && f[i + 1] <= 0xc2) return `${f.readUInt16BE(i + 7)}x${f.readUInt16BE(i + 5)}`;
  return '';
}
test('every iPhone and iPad has a launch image of exactly its size', () => { for (const l of LAUNCH) assert.equal(sizeOf(l.file), `${l.width * l.dots}x${l.height * l.dots}`); assert.equal(new Set(LAUNCH.map((l) => l.media)).size, LAUNCH.length); });
test('the pictures and icons for installing are the size the manifest says', () => {
  const m: { icons: { src: string; sizes: string }[]; screenshots: { src: string; sizes: string; form_factor: string; label: string }[] } = JSON.parse(readFileSync(new URL('../../public/app.webmanifest', import.meta.url), 'utf8'));
  for (const i of [...m.icons, ...m.screenshots]) assert.equal(sizeOf(i.src), i.sizes, i.src);
  for (const kind of ['narrow', 'wide']) { const all = m.screenshots.filter((s) => s.form_factor === kind); assert.ok(all.length > 1 && all.every((s) => s.label)); assert.equal(new Set(all.map((s) => s.sizes)).size, 1); const [w, h] = all[0].sizes.split('x').map(Number); assert.ok(Math.max(w, h) / Math.min(w, h) <= 2.3); }
});
