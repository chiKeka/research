import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // Canonical origin. Drives <link rel="canonical">, the sitemap, and RSS.
  // The verified public custom domain is canonical; preview hosts remain noncanonical.
  site: 'https://brunochikeka.com',
  // Match the no-trailing-slash canonical URLs (and vercel.json cleanUrls) so the
  // sitemap and <link rel="canonical"> agree on every route.
  trailingSlash: 'never',
  // The terminal readouts rely on literal newlines + white-space:pre-wrap; HTML
  // compression collapses those newlines into spaces, so keep it off.
  compressHTML: false,
  integrations: [sitemap()],
  // Output a fully static site (Vercel/Netlify/GitHub Pages friendly).
});
