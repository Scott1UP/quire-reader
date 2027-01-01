// Writes the headers that tell a browser what Quire may do, in the form Netlify reads. `npm run preview` sends them too, so the browser checks run under the same rules.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Everything comes from Quire's own address. The few scripts written into the page are named by their content, so no other can run there, and no other site can show Quire inside its own page. */
const rules = (html) => {
  const scripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  return {
    'Content-Security-Policy': [
      "default-src 'self'", `script-src 'self' ${[...new Set(scripts)].join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", // styles: the case is drawn with them
      "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
    ].join('; '),
    'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
};

export const headers = () => ({
  name: 'headers',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const at = fileURLToPath(dir);
      writeFileSync(`${at}/_headers`, `/*\n${Object.entries(rules(readFileSync(`${at}/index.html`, 'utf8'))).map(([name, value]) => `  ${name}: ${value}\n`).join('')}`);
    },
  },
});
/** The same headers, read back from the last build. */
export const built = () => { const file = new URL('../dist/_headers', import.meta.url); return existsSync(file) ? Object.fromEntries(readFileSync(file, 'utf8').split('\n').filter((l) => l.startsWith('  ')).map((l) => [l.slice(2, l.indexOf(': ')), l.slice(l.indexOf(': ') + 2)])) : {}; };
