// Writes the service worker, which keeps the app on your device so it opens without a connection. Books are kept by the app itself, in store.ts.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const worker = (name, files) => `const NAME = ${JSON.stringify(name)}, FILES = ${JSON.stringify(files)};
// a new version is fetched whole, then takes over at once, so the next page to load is the new one. Pages already open carry on, and the version before is kept for them
addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: f.startsWith('/_astro/') ? 'default' : 'no-cache' })))).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('quire-') && n !== NAME).slice(0, -1).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const { pathname, origin } = new URL(e.request.url);
  if (e.request.method === 'GET' && origin === location.origin && (FILES.includes(pathname) || pathname.startsWith('/_astro/'))) e.respondWith(caches.open(NAME).then((c) => c.match(pathname)).then((kept) => kept ?? caches.match(pathname)).then((kept) => kept ?? fetch(e.request)));
});
`;

export const offline = () => ({
  name: 'offline',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const at = fileURLToPath(dir), all = readdirSync(at, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.slice(at.length).replace(/^\/+/, ''));
      const files = all.filter((f) => /^(index\.html|guide\.epub|starter\.webp|app\.webmanifest|_astro\/.*|fonts\/.*\.woff2)$/.test(f)).sort(), hash = createHash('sha256');
      hash.update(readFileSync(`${at}/_headers`)); // a kept page keeps its headers, so new ones need a new version
      for (const f of files) hash.update(f).update(readFileSync(`${at}/${f}`));
      writeFileSync(`${at}/sw.js`, worker(`quire-${hash.digest('hex').slice(0, 12)}`, files.map((f) => (f === 'index.html' ? '/' : `/${f}`))));
    },
  },
});
