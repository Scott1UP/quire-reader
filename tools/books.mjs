// Makes public/guide.epub, the short guide that is on the reader from the start.
//   node tools/books.mjs
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

export function zip(files) {
  const parts = [], list = []; let at = 0;
  for (const [name, body, store] of files) {
    const n = Buffer.from(name), raw = Buffer.from(body), data = store ? raw : deflateRawSync(raw), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt16LE(33, 12); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    parts.push(h, n, data); list.push(c, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}
export function epub({ title, author, chapters, extra = [] }) {
  const page = (t, body) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en"><head><title>${t}</title></head><body>${body}</body></html>`;
  return zip([['mimetype', 'application/epub+zip', true],
    ['META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
    ['OEBPS/book.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">quire:${title}</dc:identifier><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((_, i) => `<item id="c${i}" href="c${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${chapters.map((_, i) => `<itemref idref="c${i}"/>`).join('')}</spine></package>`],
    ['OEBPS/nav.xhtml', page('Contents', `<nav epub:type="toc"><ol>${chapters.map(([t], i) => `<li><a href="c${i}.xhtml">${t}</a></li>`).join('')}</ol></nav>`)],
    ...chapters.map(([t, body], i) => [`OEBPS/c${i}.xhtml`, page(t, `<h1>${t}</h1>${body}`)]), ...extra]);
}

/** A button to a part of Quire, which only the guide can have. See epub.ts. */
const to = (at, name) => `\n<p><a href="quire:${at}">${name}</a></p>`;
const guide = { title: 'Getting to Know Quire', author: 'Read this first', chapters: [
  ['Turning pages', `
<p>Quire is a reader with a paper screen. It has one moving part, the roller below this page. Put your thumb on it and pull to the left. That is one page.</p>
<p>One pull is one page, however far you go. Pull fast and more go by, and the screen drops to plain black and white to keep up. Let go, and the page is drawn again properly.</p>
<p>You can touch the page as well. Tap the right side to go on and the left side to go back. A swipe works too. At a desk, use the arrow keys, the space bar or the wheel of your mouse.</p>
<p>Tap the top of the page for the menu. The contents, the text settings and the way back to your library are there. Tap anywhere else to put it away.</p>
<p>The roller is a button too. Press it until it clicks down, then let go, and you are back in your library.</p>`],
  ['The screen', `
<p>An ink screen has no picture made of light. It has tiny black and white grains that move, and then stay where they are. That gives it habits a phone does not have, and Quire keeps them.</p>
<p>Look closely after a turn and you may see a trace of the page before. That is called a ghost. Every sixth page the whole screen flashes black, which clears it. You can have the flash on every page and screen, or never.</p>
<p>Paper does not glow, so there is a front light. Turn it down and the page goes the grey of real ink paper. Add warmth and it turns towards candlelight, which is easier late in the evening.</p>${to('look', 'Screen settings')}
<p>Pictures are in color, though softer than on a phone. Color ink has only sixteen steps each of red, green and blue.</p>`],
  ['On your home screen', `
<p>Quire can live on your home screen like any other app. It fills the whole screen there, and your books open without a connection.</p>
<p><b>iPhone and iPad.</b> Open Quire in Safari and tap <b>Share</b>. If you don’t see it, tap the three dots beside the address first. Choose <b>Add to Home Screen</b>, and leave <b>Open as Web App</b> on.</p>
<p>Do this before you add books. The app may start with a new shelf and a new case, and what you have in Safari stays in Safari.</p>
<p><b>Android.</b> In Chrome, tap the three dots, then <b>Add to Home screen</b> or <b>Install app</b>.</p>
<p><b>A computer.</b> In Chrome or Edge, click the install button at the end of the address bar. In Safari on a Mac, open the File menu and choose <b>Add to Dock</b>.</p>`],
  ['Finding books', `
<p>From the library, tap <b>Browse free classics</b> to find well-known books that are out of copyright, from Project Gutenberg. Search by title or author and tap one. It opens here and goes on your shelf.</p>${to('classics', 'Browse free classics')}
<p>You can bring your own books as well. Tap <b>+</b> and choose an EPUB. Many shops and authors sell them unlocked. Books locked by their publisher can’t be opened.</p>
<p>Your books stay in this browser, on this device, and open without a connection.</p>
<p>To take a book off the shelf, open it, tap the top of the page, then <b>Go to</b>, and look at the bottom.</p>`],
  ['Your case', `
<p>The case is yours to make. In the library, tap the small reader with a pencil, and this one moves away so you can see all of it. Choose a cloth or mix a color, print a pattern on it, or cover it with a photo.</p>
<p>The roller can have another texture and another color, and sit where your thumb is. You can have your name stamped beside it.</p>${to('case', 'Design your case')}`],
  ['Keeping a line', `
<p>Hold your finger on a word, slide over the words you want, and tap <b>Highlight</b>, or <b>Copy</b> to take them elsewhere. Pull either end to change it. To go on to the next page, rest your finger at the end of the last line until the page turns. With a mouse, drag across the words.</p>
<p>What you highlight takes the color of your roller. To remove a highlight, choose it again and tap <b>Remove</b>.</p>
<p>Your highlights are listed under <b>Go to</b>, next to the contents. Tap one to return to its page.</p>
<p>That is all there is to learn. Go back to the library and choose something to read.</p>`],
] };
if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(new URL('../public/guide.epub', import.meta.url), epub(guide));
