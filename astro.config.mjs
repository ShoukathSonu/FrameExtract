import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://frameextract.com',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) =>
        !page.endsWith('/404') &&
        !page.endsWith('/404/') &&
        !page.endsWith('/500') &&
        !page.endsWith('/500/'),
      serialize(item) {
        if (item.url === 'https://frameextract.com/' || item.url === 'https://frameextract.com') {
          item.priority = 1.0;
          item.changefreq = 'daily';
        } else if (item.url.includes('/tools/')) {
          item.priority = 0.9;
          item.changefreq = 'weekly';
        } else if (item.url.includes('/compare/')) {
          item.priority = 0.9;
          item.changefreq = 'weekly';
        } else if (item.url.includes('/use-cases/')) {
          item.priority = 0.85;
          item.changefreq = 'weekly';
        } else if (item.url.includes('/questions/')) {
          item.priority = 0.85;
          item.changefreq = 'weekly';
        } else if (item.url.includes('/about') || item.url.includes('/contact')) {
          item.priority = 0.7;
          item.changefreq = 'monthly';
        } else {
          item.priority = 0.6;
          item.changefreq = 'monthly';
        }
        return item;
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    server: {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'credentialless',
      },
    },
    worker: {
      format: 'es',
    },
  },
});
