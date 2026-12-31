// Draws what people see when they install Quire: the launch images for iPhone and iPad, and the pictures Android and Chrome show beside the install button.
//   npm run build && npm run preview, then: node tools/install.mjs
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { LAUNCH } from '../src/app/launch.ts';
import { GREEN, MARK, MARK_BOX, PINK, svg } from '../src/app/mark.ts';
const site = 'http://localhost:4391/', out = fileURLToPath(new URL('../public/', import.meta.url)), b = await chromium.launch();
for (const d of ['launch', 'screens']) mkdirSync(out + d, { recursive: true });

// The launch image is the app's icon grown to fill the screen. Your case can be any color, so this doesn't guess at it.
const mark = svg(MARK, MARK_BOX, PINK).replace('<svg', '<svg style="display:block;width:96px"');
await Promise.all([2, 3].map(async (dots) => {
  const c = await b.newContext({ deviceScaleFactor: dots }), p = await c.newPage(); await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${GREEN}">${mark}`);
  for (const l of LAUNCH.filter((x) => x.dots === dots)) { await p.setViewportSize({ width: l.width, height: l.height }); await p.screenshot({ path: out + l.file.slice(1) }); }
  await c.close();
}));

const leaves = { case: { color: '#1f2f66', accent: '#f1d466', grip: '#f1d466', pattern: 'leaves', roller: 'diamond', place: 'middle', edge: 16, corner: 26, name: '' } };
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' }, desk = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, serviceWorkers: 'block' };
const open = async (o, settings) => { const c = await b.newContext(o), p = await c.newPage(); p.setDefaultTimeout(9000); if (settings) await p.addInitScript((s) => { if (!localStorage.getItem('quire:settings')) localStorage.setItem('quire:settings', JSON.stringify(s)); }, settings); await p.goto(site); await p.waitForSelector('.now'); await p.waitForTimeout(700); return p; };
const shoot = (p, name) => p.screenshot({ path: `${out}screens/${name}.jpg`, type: 'jpeg', quality: 86 });
const ready = async (p) => { await p.waitForFunction(() => document.querySelector('.leaf:not([inert]) .flow *')); await p.waitForTimeout(800); };
/** Opens a classic and turns to the start of a chapter. */
const read = async (p, book, chapter) => {
  await p.click('.line:has-text("Browse free classics")'); await p.fill('input[type=search]', book); await p.click('.page .line, .line'); await ready(p);
  if (chapter) { const s = await p.locator('.sheet').boundingBox(); await p.mouse.click(s.x + s.width / 2, s.y + 30); await p.click('text=Go to'); await p.waitForTimeout(300); const line = p.locator('.view.over .line, [role=dialog] .line').filter({ hasText: chapter }).first(); while (!(await line.count())) { await p.click('[aria-label="Next page"]:not([data-zone])'); await p.waitForTimeout(100); } await line.click(); await ready(p); }
};
const home = async (p) => { await p.goto('about:blank'); await p.goto(site); await p.waitForSelector('.now'); await p.waitForTimeout(700); };
await Promise.all([
  async () => { const p = await open(phone); for (const [book, chapter] of [['walden', /The Ponds/], ['moby', /CHAPTER XVI\./], ['frankenstein', /Chapter 10/], ['pride and prejudice', /CHAPTER XLIV\./]]) { await read(p, book, chapter); await home(p); } await shoot(p, 'shelf'); await p.click('text=Browse >> visible=true'); await p.waitForTimeout(700); await shoot(p, 'browse'); },
  async () => { const p = await open(phone); await read(p, 'wonderland', /Rabbit/i); await shoot(p, 'page'); },
  async () => { const p = await open(phone, leaves); await p.click('#to-case'); await p.waitForSelector('.bench'); await p.waitForTimeout(1000); await shoot(p, 'case'); },
  async () => { const p = await open(desk); await read(p, 'wonderland', /Rabbit/i); await p.mouse.move(5, 5); await shoot(p, 'page-wide'); },
  async () => { const p = await open(desk, leaves); await p.click('#to-case'); await p.waitForSelector('.bench'); await p.waitForTimeout(1000); await p.mouse.move(5, 5); await shoot(p, 'case-wide'); },
].map((f) => f()));
await b.close();
