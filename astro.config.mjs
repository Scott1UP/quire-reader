import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { offline } from './tools/offline.mjs';

// The share image needs the site's full address. Netlify gives it; anywhere else, set SITE_URL.
const { SITE_URL, CONTEXT, DEPLOY_PRIME_URL, URL: LIVE } = process.env;

export default defineConfig({
  site: SITE_URL || (CONTEXT === 'production' ? LIVE : DEPLOY_PRIME_URL) || 'http://localhost:4391',
  integrations: [react(), offline()],
  devToolbar: { enabled: false },
});
