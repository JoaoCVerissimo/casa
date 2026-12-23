import { defineConfig } from 'astro/config';

export default defineConfig({
  // Set `site` to the real domain once there is one: it fills in canonical links.
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  vite: {
    // Some of the workshop's tools do their work in the background, and load what they need in pieces.
    worker: { format: 'es' },
    // Known from the start, so that `pnpm dev` does not reload the page when a tool is picked up for the first time.
    optimizeDeps: {
      include: ['three', 'three/addons/geometries/RoundedBoxGeometry.js', 'fflate', 'exifreader', 'age-encryption', 'mediabunny'],
      exclude: ['@imagemagick/magick-wasm'],
    },
  },
});
