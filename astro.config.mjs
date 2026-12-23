import { defineConfig } from 'astro/config';

export default defineConfig({
  // Set `site` to the real domain once there is one: it fills in canonical links.
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  // Some of the workshop's tools do their work in the background, and load what they need in pieces.
  vite: { worker: { format: 'es' }, optimizeDeps: { exclude: ['@imagemagick/magick-wasm'] } },
});
