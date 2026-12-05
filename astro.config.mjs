import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import markdoc from '@astrojs/markdoc';
import keystatic from '@keystatic/astro';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Every existing page stays prerendered (static HTML on the edge, as today).
  // Keystatic injects /keystatic and /api/keystatic/* as on-demand routes; the
  // Cloudflare adapter runs only those in the Worker.
  output: 'static',
  adapter: cloudflare({
    // Exposes wrangler.jsonc bindings (env.DB → D1) in `astro dev`
    // via Astro.locals.runtime.env, backed by the local .wrangler state.
    platformProxy: { enabled: true },
    // Optimise images at build time; sharp cannot run inside a Worker.
    imageService: 'compile',
  }),

  integrations: [
    react(),   // existing islands + the Keystatic admin UI
    markdoc(), // renders the Keystatic "Product Narrative" (.mdoc) field
    keystatic(),
  ],

  vite: {
    plugins: [tailwindcss()],
    resolve: {
      // React 19 on Workers: use the edge server renderer (the browser build
      // needs MessageChannel, which Workers don't provide). Production only.
      alias: import.meta.env.PROD ? { 'react-dom/server': 'react-dom/server.edge' } : undefined,
    },
  },
});
