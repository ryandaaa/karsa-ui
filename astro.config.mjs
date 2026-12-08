import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://karsa.ryanda.my.id',
  output: 'static',
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport'
  },
  build: {
    inlineStylesheets: 'never'
  }
});
