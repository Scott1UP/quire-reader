// Turns an EPUB into plain chapters. The book's own styles, scripts and links are left behind.
import { EDIT_CASE, SEARCH, SUN } from './glyphs.ts';
import { toInk } from './light.ts';
import { openZip } from './zip.ts';

export interface Chapter { html: string; chars: number }
export interface Heading { title: string; ch: number; off: number }
export interface Book { id: string; title: string; author: string; added: number; cover: Blob | null; chapters: Chapter[]; toc: Heading[]; images: Record<string, Blob>; /** Pictures were once kept in greys. */ inColor?: boolean }
export class BookError extends Error { name = 'BookError'; }

/** Where the guide's buttons can lead. */
const PARTS = { look: SUN, case: EDIT_CASE, classics: SEARCH };
const KEEP = new Set('p h1 h2 h3 h4 h5 h6 em i strong b blockquote br hr ul ol li sup sub figure figcaption table thead tbody tr td th pre code div section dl dt dd'.split(' '));
const DROP = new Set('script style head title link meta iframe object embed audio video form input button select textarea template math noscript'.split(' '));

/** "../Images/a%20b.png" seen from "OEBPS/Text/one.xhtml" is "OEBPS/Images/a b.png". */
export function resolve(from: string, href: string): string {
  let path = href.split('#')[0]; try { path = decodeURIComponent(path); } catch { /* keep it as written */ }
  if (!path) return from;
  const out = path.startsWith('/') ? [] : from.split('/').slice(0, -1);
  for (const part of path.split('/')) { if (part === '..') out.pop(); else if (part && part !== '.') out.push(part); }
  return out.join('/');
}

const xml = (s: string, type: DOMParserSupportedType = 'application/xml') => new DOMParser().parseFromString(s, type);
const all = (d: Document | Element, tag: string) => [...d.getElementsByTagNameNS('*', tag)];
const said = (e: Element | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

function clean(source: string, path: string, wanted: Set<string>, held: Set<string>, buttons: boolean): { chapter: Chapter; marks: Map<string, number> } {
  let d = xml(source, 'application/xhtml+xml'); if (d.getElementsByTagName('parsererror').length) d = xml(source, 'text/html');
  const body = all(d, 'body')[0] ?? d.documentElement, home = document.implementation.createHTMLDocument('').createElement('div'), marks = new Map<string, number>();
  let chars = 0;
  const walk = (from: Node, to: Element) => {
    for (const n of from.childNodes) {
      if (n.nodeType === 3) { const t = (n.nodeValue ?? '').replace(/[\s\u200b]+/g, (s) => (s.includes('\u00a0') ? '\u00a0' : ' ')); if (t !== ' ' || (to.lastChild && to.lastChild.nodeType !== 8)) { to.append(t); chars += t.length; } continue; }
      if (n.nodeType !== 1) continue;
      const e = n as Element, tag = e.localName.toLowerCase(); if (DROP.has(tag)) continue;
      const id = e.getAttribute('id') ?? e.getAttribute('name'); if (id) marks.set(id, chars);
      const src = tag === 'img' ? e.getAttribute('src') : tag === 'image' ? e.getAttribute('href') ?? e.getAttributeNS('http://www.w3.org/1999/xlink', 'href') : null;
      if (src) { const name = resolve(path, src); if (!held.has(name)) continue; const img = home.ownerDocument.createElement('img'); wanted.add(name); img.setAttribute('data-name', name); img.alt = e.getAttribute('alt') ?? ''; to.append(img); continue; }
      const part = buttons && tag === 'a' ? (Object.keys(PARTS) as (keyof typeof PARTS)[]).find((p) => e.getAttribute('href') === `quire:${p}`) : undefined;
      if (part) { const b = home.ownerDocument.createElement('button'); b.dataset.go = part; b.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${PARTS[part]}"/></svg>`; to.append(b); walk(e, b); continue; }
      if (KEEP.has(tag)) { const made = home.ownerDocument.createElement(tag); to.append(made); walk(e, made); } else walk(e, to);
    }
  };
  walk(body, home);
  return { chapter: { html: home.innerHTML, chars: home.textContent?.trim() ? home.textContent.length : 0 }, marks };
}

/** A picture as the screen draws it, no bigger than the page. */
async function inkPicture(bytes: Uint8Array<ArrayBuffer>, type: string, most: number): Promise<Blob | null> {
  try {
    const blob = new Blob([bytes], { type }), url = URL.createObjectURL(blob), img = new Image();
    img.src = url; await img.decode().finally(() => URL.revokeObjectURL(url));
    const w = img.naturalWidth || 600, h = img.naturalHeight || 800, k = Math.min(1, most / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height); toInk(px.data, c.width, c.height); g.putImageData(px, 0, 0);
    return await new Promise((done) => c.toBlob(done, 'image/png'));
  } catch { return null; }
}

/** `buttons` is for the guide, whose links can lead to other parts of Quire. In any other book they are plain words. */
export async function readEpub(file: ArrayBuffer, buttons = false): Promise<Omit<Book, 'id' | 'added'>> {
  let zip; try { zip = openZip(file); } catch { throw new BookError('This isn’t an EPUB file. Choose the EPUB when you download a book.'); }
  const box = await zip.text('META-INF/container.xml'), opfPath = box && all(xml(box), 'rootfile')[0]?.getAttribute('full-path'), opfText = opfPath && await zip.text(opfPath);
  if (!opfPath || !opfText) throw new BookError('This file isn’t a complete EPUB.');
  // fonts are often scrambled in ordinary books; anything else scrambled means the book is locked
  const locks = await zip.text('META-INF/encryption.xml');
  if (locks && all(xml(locks), 'EncryptionMethod').some((e) => !/adobe\.com\/pdf\/enc#RC|idpf\.org\/2008\/embedding/.test(e.getAttribute('Algorithm') ?? ''))) throw new BookError('This book is locked by its publisher, so it can only be read in the shop’s own app.');

  const opf = xml(opfText), items = new Map(all(opf, 'item').map((e) => [e.getAttribute('id'), { path: resolve(opfPath, e.getAttribute('href') ?? ''), type: e.getAttribute('media-type') ?? '', props: e.getAttribute('properties') ?? '' }]));
  const spine = all(opf, 'itemref').filter((e) => e.getAttribute('linear') !== 'no').map((e) => items.get(e.getAttribute('idref'))).filter((i) => i !== undefined);
  const chapters: Chapter[] = [], where = new Map<string, { ch: number; marks: Map<string, number> }>(), wanted = new Set<string>(), held = new Set(zip.names);
  for (const { path } of spine) {
    const source = await zip.text(path); if (!source) continue;
    const { chapter, marks } = clean(source, path, wanted, held, buttons);
    if (!chapter.chars && !chapter.html.includes('<img')) continue; // a page whose picture was left out
    where.set(path, { ch: chapters.length, marks }); chapters.push(chapter);
  }
  if (!chapters.some((c) => c.chars)) throw new BookError('There is no text in this file.');

  const toc: Heading[] = [], add = (title: string, from: string, href: string | null) => { const spot = href && where.get(resolve(from, href)); if (title && spot) toc.push({ title, ch: spot.ch, off: spot.marks.get(decodeURIComponent(href.split('#')[1] ?? '')) ?? 0 }); };
  const nav = [...items.values()].find((i) => i.props.split(' ').includes('nav')), ncx = [...items.values()].find((i) => i.type === 'application/x-dtbncx+xml');
  if (nav) { const d = xml(await zip.text(nav.path) ?? ''), list = all(d, 'nav').find((n) => /\btoc\b/.test(n.getAttributeNS('http://www.idpf.org/2007/ops', 'type') ?? '')) ?? all(d, 'nav')[0]; if (list) for (const a of all(list, 'a')) add(said(a), nav.path, a.getAttribute('href')); }
  if (!toc.length && ncx) for (const p of all(xml(await zip.text(ncx.path) ?? ''), 'navPoint')) add(said(all(p, 'text')[0]), ncx.path, all(p, 'content')[0]?.getAttribute('src') ?? null);

  const type = (name: string) => [...items.values()].find((i) => i.path === name)?.type || (/\.svg$/i.test(name) ? 'image/svg+xml' : ''), images: Record<string, Blob> = {};
  for (const name of wanted) { const b = await zip.bytes(name), made = b && await inkPicture(b, type(name), 1680); if (made) images[name] = made; }
  const coverId = all(opf, 'meta').find((m) => m.getAttribute('name') === 'cover')?.getAttribute('content');
  const cover = [...items.values()].find((i) => i.props.split(' ').includes('cover-image')) ?? (coverId ? items.get(coverId) : undefined), art = cover && await zip.bytes(cover.path);
  return { title: said(all(opf, 'title')[0]) || 'Untitled', author: all(opf, 'creator').map(said).filter(Boolean).join(', '), cover: art ? await inkPicture(art, cover.type, 480) : null, chapters, toc, images, inColor: true };
}
