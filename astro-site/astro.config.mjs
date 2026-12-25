import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://metacortex.engineer',
  output: 'static',
  build: {
    format: 'directory',
  },
  redirects: {
    '/building-knowledge-graph-from-covid-medical-literature-kaggle-cord19-competition-f0178d2a19bd': '/post/building-knowledge-graph-from-covid-medical-literature-kaggle-cord19-competition/',
  },
  markdown: {
    // The default theme (github-dark) shows comments at 3.04:1, below WCAG AA.
    shikiConfig: { theme: 'github-dark-default' },
  },
  integrations: [sitemap()],
});
