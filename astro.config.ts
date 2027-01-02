import { defineConfig } from 'astro/config';
import { doors } from './scripts/doors.ts';
import { guarded, listed, packed, straight } from './scripts/finish.ts';
import { pared } from './scripts/pare.ts';

/**
 * Where the site is. Vercel says so while it builds it, and says the new one as soon as there is a domain of its own.
 * Whoever wants to put it somewhere else says it with `SITE=https://…`. Without either, the pages just do not mention it.
 */
const { SITE, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
const site = SITE || (VERCEL_PROJECT_PRODUCTION_URL && `https://${VERCEL_PROJECT_PRODUCTION_URL}`);

/** The program for old films can work on a server as well, and would ask Node for something there. In a browser, that stays empty, instead of becoming one more file that wants something from the first one. */
const nowhere = {
  name: 'nowhere',
  enforce: 'pre' as const,
  resolveId: (id: string) => (id === 'node:module' ? '\0nowhere' : null),
  load: (id: string) => (id === '\0nowhere' ? 'export {};' : null),
};

/**
 * Since version 6, the fonts have arrows, fractions and the thinnest spaces in a file of their own, and a browser takes
 * all of it (66 KB) for a single one of them. Every book has some. They are in every computer as well, so I leave that file out.
 */
const lighter = {
  name: 'lighter',
  enforce: 'pre' as const,
  transform: (code: string, id: string) => (/@fontsource-variable\/.*\.css/.test(id) ? code.replace(/@font-face \{[^}]*-extra-[^}]*\}/g, '') : null),
};

export default defineConfig({
  ...(site && { site }),
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  // Where a line ends in the source, there is a space on the page. Astro would leave it out otherwise, and glue two words together.
  compressHTML: true,
  integrations: [packed, straight, guarded, listed, doors],
  vite: {
    plugins: [lighter, pared()],
    // `pnpm dev` works these out before anybody asks for them.
    server: { warmup: { clientFiles: ['./src/casa/main.ts', './src/*/room.ts'] } },
    // Some of the workshop's tools do their work in the background, and load what they need in pieces. What more than one
    // piece needs gets a file of its own. In the first one it would be there twice: Safari starts that one anew for whoever imports it.
    worker: { format: 'es', plugins: () => [nowhere], rollupOptions: { output: { manualChunks: (id) => (id.includes('/node_modules/mediabunny/') ? 'mediabunny' : undefined) } } },
    // Known from the start, so that `pnpm dev` does not reload the page when a tool is picked up for the first time.
    optimizeDeps: {
      include: ['three', 'fflate', 'exifreader', 'age-encryption', 'mediabunny', 'astronomy-engine', 'satellite.js', '@mediabunny/mp3-encoder', '@mediabunny/flac-encoder', '@mediabunny/aac-encoder', 'gifenc', 'pdfjs-dist/legacy/build/pdf.min.mjs'],
      exclude: ['@imagemagick/magick-wasm', '@ffmpeg/core'],
    },
  },
});
