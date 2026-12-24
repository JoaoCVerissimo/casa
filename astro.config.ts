import { defineConfig } from 'astro/config';
import { guarded, packed, straight } from './scripts/finish.ts';

/**
 * Where the site is. Vercel says so while it builds it, and says the new one as soon as there is a domain of its own.
 * Whoever wants to put it somewhere else says it with `SITE=https://…`. Without either, the pages just do not mention it.
 */
const { SITE, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
const site = SITE ?? (VERCEL_PROJECT_PRODUCTION_URL && `https://${VERCEL_PROJECT_PRODUCTION_URL}`);

export default defineConfig({
  ...(site && { site }),
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  integrations: [packed, straight, guarded],
  vite: {
    // `pnpm dev` works these out before anybody asks for them.
    server: { warmup: { clientFiles: ['./src/casa/main.ts', './src/*/room.ts'] } },
    // Some of the workshop's tools do their work in the background, and load what they need in pieces.
    worker: { format: 'es' },
    // Known from the start, so that `pnpm dev` does not reload the page when a tool is picked up for the first time.
    optimizeDeps: {
      include: ['three', 'fflate', 'exifreader', 'age-encryption', 'mediabunny', 'astronomy-engine', 'satellite.js', '@mediabunny/mp3-encoder', '@mediabunny/flac-encoder', '@mediabunny/aac-encoder', 'gifenc', 'pdfjs-dist/legacy/build/pdf.min.mjs'],
      exclude: ['@imagemagick/magick-wasm', '@ffmpeg/core'],
    },
  },
});
