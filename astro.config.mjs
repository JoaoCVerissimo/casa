import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { defineConfig } from 'astro/config';

/**
 * The large parts of the workshop (15 and 32 MB) become a third of their size. Many servers would do that by themselves,
 * but not all, and some do not take files of more than 25 MB. `src/lib/part.ts` unpacks them again.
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

/**
 * A script names the files it needs, and those name theirs. From far away every one of these steps takes a while,
 * so each page names all of them at the top.
 */
const straight = {
  name: 'straight',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const needs = (name, all) => {
        if (all.has(name)) return all;
        all.add(name);
        const text = readFileSync(new URL(`_astro/${name}`, dir), 'utf8');
        for (const [, next] of text.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) needs(next, all);
        return all;
      };
      for (const file of readdirSync(dir, { recursive: true })) {
        if (!file.endsWith('.html')) continue;
        const page = readFileSync(new URL(file, dir), 'utf8');
        const all = new Set();
        let base = '';
        for (const [, to, name] of page.matchAll(/<script type="module"(?: src=|>import\s*)"([^"]*\/_astro\/)([^"]+\.js)"/g)) {
          base = to;
          needs(name, all);
        }
        // There are a few of them, and the picture of the room should not have to wait for any.
        const links = [...all].map((name) => `<link rel="modulepreload" fetchpriority="low" href="${base}${name}">`).join('');
        writeFileSync(new URL(file, dir), page.replace('</head>', () => `${links}</head>`).replaceAll('<script type="module"', '<script type="module" fetchpriority="low"'));
      }
    },
  },
};

export default defineConfig({
  // Set `site` to the real domain once there is one: it fills in canonical links.
  devToolbar: { enabled: false },
  trailingSlash: 'ignore',
  integrations: [packed, straight],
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
