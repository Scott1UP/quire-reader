// Writes the service worker, which keeps the app on your device so it opens without a connection. Books are kept by the app itself, in store.ts.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const worker = (name, files) => `const NAME = ${JSON.stringify(name)}, FILES = ${JSON.stringify(files)};
// a new version is fetched whole while the old one is in use, and takes over once every page of the old one is closed
addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: f.startsWith('/_astro/') ? 'default' : 'no-cache' }))))));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('quire-') && n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const { pathname, origin } = new URL(e.request.url);
  if (e.request.method === 'GET' && origin === location.origin && FILES.includes(pathname)) e.respondWith(caches.open(NAME).then((c) => c.match(pathname)).then((kept) => kept ?? fetch(e.request)));
});
`;

export const offline = () => ({
  name: 'offline',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const at = fileURLToPath(dir), all = readdirSync(at, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.slice(at.length).replace(/^\/+/, ''));
      const files = all.filter((f) => /^(index\.html|guide\.epub|starter\.webp|app\.webmanifest|_astro\/.*|fonts\/.*\.woff2)$/.test(f)).sort(), hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(`${at}/${f}`));
      writeFileSync(`${at}/sw.js`, worker(`quire-${hash.digest('hex').slice(0, 12)}`, files.map((f) => (f === 'index.html' ? '/' : `/${f}`))));
    },
  },
});
