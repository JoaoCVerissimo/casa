import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'astro/config';

/**
 * The large parts of the workshop (15 and 32 MB) become a third of their size. Many servers would do that by themselves,
 * but not all, and some do not take files of more than 25 MB. `src/workshop/kit/part.ts` unpacks them again.
 */
const packed = {
  name: 'packed',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const parts = new URL('_astro/', dir);
      for (const name of readdirSync(parts)) if (name.endsWith('.wasm')) writeFileSync(new URL(name, parts), gzipSync(readFileSync(new URL(name, parts)), { level: 9 }));
    },
  },
};

export default defineConfig({
  // Set `site` to the real domain once there is one: it fills in canonical links.
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  integrations: [packed],
  vite: {
    // Some of the workshop's tools do their work in the background, and load what they need in pieces.
    worker: { format: 'es' },
    // Known from the start, so that `pnpm dev` does not reload the page when a tool is picked up for the first time.
    optimizeDeps: {
      include: ['three', 'three/addons/geometries/RoundedBoxGeometry.js', 'fflate', 'exifreader', 'age-encryption', 'mediabunny', '@mediabunny/mp3-encoder', '@mediabunny/flac-encoder', '@mediabunny/aac-encoder', 'gifenc'],
      exclude: ['@imagemagick/magick-wasm', '@ffmpeg/core'],
    },
  },
});
