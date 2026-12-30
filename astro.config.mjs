import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://wild-game-platform.pages.dev',
  output: 'static',
  compressHTML: true,
  integrations: [
    mdx(),
    preact(),
    sitemap(),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
