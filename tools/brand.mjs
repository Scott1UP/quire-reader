// Draws Quire's share image and icons from the running app and its mark.
//   npm run build && npm run preview, then: node tools/brand.mjs [folder for the brand sheet]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { CHALK, GREEN, INK, MARK, MARK_BOX, NAME, NAME_BOX, PINK, svg, TAB } from '../src/app/mark.ts';
const site = 'http://localhost:4391/', out = fileURLToPath(new URL('../public/', import.meta.url)), kept = new URL('../brand/', import.meta.url), sheet = process.argv[2];
mkdirSync(kept, { recursive: true });
for (const [n, c] of [['green', GREEN], ['pink', PINK], ['ink', INK]]) { writeFileSync(new URL(`mark-${n}.svg`, kept), svg(MARK, MARK_BOX, c)); writeFileSync(new URL(`name-${n}.svg`, kept), svg(NAME, NAME_BOX, c)); }
writeFileSync(new URL('tab-icon.svg', kept), TAB);

const b = await chromium.launch(), draw = (body, box, color, style) => svg(body, box, color).replace('<svg', `<svg style="display:block;flex:none;${style}"`);
/** A blank page on the same address as the site, so its typefaces load. */
const page = async (html, width, height, scale = 1) => { const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: scale }), p = await c.newPage(); await p.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: `<style>@font-face{font-family:A;src:url(/fonts/atkinson.woff2);font-weight:400 800}@font-face{font-family:L;src:url(/fonts/literata.woff2);font-weight:400 900}*{box-sizing:border-box;margin:0}</style>${html}` })); await p.goto('http://localhost:4391/blank'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); return p; };

// Icons. Each square of the letter covers a whole number of pixels. The phone rounds the corners itself, and a maskable one keeps clear of them.
await Promise.all([['icon-180', 180, 8], ['icon-192', 192, 8], ['icon-512', 512, 22], ['icon-mask', 512, 17]].map(async ([name, size, dot]) => { const p = await page(`<body style="height:100vh;display:grid;place-items:center;background:${GREEN}">${draw(MARK, MARK_BOX, PINK, `width:${dot * 16}px`)}`, size, size); await p.screenshot({ path: `${out}${name}.png` }); await p.context().close(); }));

// The share image: a shelf of readers, each open at a different classic and in its own case.
const shelf = [
  ['wonderland', 'Rabbit', { color: '#f7b7d2', accent: '#b81d3c', grip: '#b81d3c', pattern: 'check', roller: 'milled' }],
  ['time machine', 'I. Introduction', { color: '#9cc4e4', accent: '#1f2f66', grip: '#1f2f66', pattern: 'scallops', roller: 'diamond' }],
  ['moby', 'CHAPTER I.', { color: '#1f2f66', accent: '#f1d466', grip: '#f1d466', pattern: 'stripes', roller: 'ribbed' }],
  ['pride and prejudice', 'Chapter I.', { color: '#f1d466', accent: '#222625', grip: '#222625', pattern: 'leaves', roller: 'milled' }],
  ['frankenstein', 'Letter 1', { color: '#6a4c9c', accent: '#f7b7d2', grip: '#9cc4e4', pattern: 'dots', roller: 'dotted' }],
];
const shots = await Promise.all(shelf.map(async ([book, chapter, look]) => {
  const c = await b.newContext({ viewport: { width: 1000, height: 760 }, deviceScaleFactor: 1.5 }), p = await c.newPage(); p.setDefaultTimeout(8000);
  await p.addInitScript((s) => localStorage.setItem('quire:settings', JSON.stringify(s)), { light: 22, warmth: 0, size: 4, case: { edge: 20, corner: 34, place: 'middle', name: '', ...look } });
  await p.goto(site); await p.click('text=Browse >> visible=true'); await p.fill('input[type=search]', book); await p.click('.line'); await p.waitForSelector('.leaf:not([inert]) .flow *', { state: 'attached' }); await p.waitForTimeout(700); await p.mouse.click(500, 80); await p.click('text=Go to'); await p.waitForTimeout(300);
  const line = p.locator('.line').filter({ hasText: new RegExp(chapter.replace(/\./g, '\\.'), 'i') }).first(); while (!(await line.count())) { await p.click('[aria-label="Next page"]:not([data-zone])'); await p.waitForTimeout(100); }
  await line.click(); await p.waitForTimeout(800); await p.addStyleTag({ content: 'html, body { background: none !important; transition: none !important } .device { box-shadow: none !important } .foot { visibility: hidden }' });
  const png = await p.locator('.device').screenshot({ omitBackground: true }); await c.close(); return `data:image/png;base64,${png.toString('base64')}`;
}));
const og = await page(`<body style="position:relative;overflow:hidden;background:${GREEN}">${draw(NAME, NAME_BOX, PINK, 'position:absolute;left:306px;top:48px;width:588px')}<div style="position:absolute;top:292px;left:-58px;display:flex;gap:22px">${shots.map((d, i) => `<img src="${d}" style="width:246px;height:max-content;transform:translateY(${[46, 18, 4, 18, 46][i]}px)">`).join('')}</div>`, 1200, 630);
await og.screenshot({ path: `${out}og.jpg`, type: 'jpeg', quality: 88 }); const card = `data:image/png;base64,${(await og.screenshot()).toString('base64')}`;

if (sheet) {
  const tile = (size, bg, c, dot) => `<div style="width:${size}px;height:${size}px;border-radius:${size * .225}px;background:${bg};display:grid;place-items:center;flex:none">${draw(MARK, MARK_BOX, c, `width:${dot * 16}px`)}</div>`, tab = (s) => TAB.replace('<svg', `<svg width="${s}" height="${s}"`);
  const swatch = (n, h, on, grow) => `<div style="flex:${grow};background:${h};color:${on};padding:16px 18px;height:132px;display:flex;flex-direction:column;justify-content:space-between"><b>${n}</b><span>${h}</span></div>`, tabbed = (bg, c) => `<div class="r" style="gap:12px;background:${bg};color:${c};border-radius:12px 12px 0 0;padding:14px 56px 14px 16px">${tab(16)}<span style="font:13px system-ui">Quire</span></div>`;
  const q = await page(`<style>body{background:#fff;color:${INK};font:500 17px/1.4 A;padding:0 0 56px;display:grid;gap:44px}.r{display:flex;align-items:center;gap:28px}section{padding:0 56px}</style>
    <div style="background:${GREEN};height:430px;display:grid;place-items:center">${draw(NAME, NAME_BOX, PINK, 'width:784px')}</div>
    <section class="r" style="justify-content:space-between">${tile(180, GREEN, PINK, 8)}${tile(120, PINK, GREEN, 5)}${tile(120, CHALK, INK, 5)}${tile(120, INK, CHALK, 5)}${tile(60, GREEN, PINK, 2.5)}<div style="display:grid;gap:14px">${tabbed('#eceeec', '#222')}${tabbed('#26272b', '#eee')}</div>${tab(32)}</section>
    <section><div style="display:flex;border-radius:14px;overflow:hidden">${swatch('Bottle', GREEN, PINK, 3)}${swatch('Rose', PINK, GREEN, 2)}${swatch('Chalk', CHALK, INK, 1)}${swatch('Ink', INK, CHALK, 1)}</div></section>
    <section class="r" style="align-items:flex-start;gap:48px"><div style="flex:1"><div style="font:600 42px/1.15 L">Literata for reading</div><p style="margin-top:10px">Titles and every page.</p></div><div style="flex:1"><div style="font-size:40px;font-weight:600;line-height:1.2">Atkinson for doing</div><p style="margin-top:10px">Buttons, labels and page numbers.</p></div></section>
    <section><img src="${card}" style="width:100%;border-radius:14px;display:block"></section>`, 1200, 1400, 1.5); await q.screenshot({ path: `${sheet}/quire-brand.png`, fullPage: true });
}
await b.close();
