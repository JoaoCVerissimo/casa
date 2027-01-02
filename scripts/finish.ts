import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import type { AstroIntegration } from 'astro';
import { guarded as guard } from '../src/lib/guard.ts';
import { bundleOf, type Bundle, type List, type Piece } from '../src/pocket/list.ts';

/** What still has to happen to the site once Astro has built it. `astro.config.ts` names these in the order they go. */

const pagesIn = (dir: URL) => readdirSync(dir, { recursive: true }).map(String).filter((file) => file.endsWith('.html')).map((file) => new URL(file, dir));

/**
 * The large parts of the workshop (15 and 35 MB) become a third of their size. Many servers would do that by themselves,
 * but not all, and some do not take files of more than 25 MB. `src/lib/part.ts` unpacks them again.
 */
export const packed: AstroIntegration = {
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
export const straight: AstroIntegration = {
  name: 'straight',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const needs = (name: string, all: Set<string>): Set<string> => {
        if (all.has(name)) return all;
        all.add(name);
        const text = readFileSync(new URL(`_astro/${name}`, dir), 'utf8');
        for (const [, next] of text.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g)) needs(next!, all);
        return all;
      };
      for (const file of pagesIn(dir)) {
        const page = readFileSync(file, 'utf8');
        const all = new Set<string>();
        let base = '';
        for (const [, to, name] of page.matchAll(/<script type="module"(?: src=|>import\s*)"([^"]*\/_astro\/)([^"]+\.js)"/g)) {
          base = to!;
          needs(name!, all);
        }
        // There are a few of them, and the picture of the room should not have to wait for any.
        const links = [...all].map((name) => `<link rel="modulepreload" fetchpriority="low" href="${base}${name}">`).join('');
        writeFileSync(file, page.replace('</head>', () => `${links}</head>`).replaceAll('<script type="module"', '<script type="module" fetchpriority="low"'));
      }
    },
  },
};

/** Every page tells the browser whom it may talk to. Nothing may change a page after this, because it knows the scripts by their looks. */
export const guarded: AstroIntegration = {
  name: 'guarded',
  hooks: {
    'astro:build:done': ({ dir }) => {
      for (const file of pagesIn(dir)) writeFileSync(file, guard(readFileSync(file, 'utf8')));
    },
  },
};

/**
 * Writes down everything there is, for whoever takes the house along: once for the sheet next to the key, and once for the
 * keeper, `/sw.js`. A browser compares that one with the one it has, and when a single letter is different, it knows that
 * there is a new house. This has to be the last one, because it wants to know what all of it weighs.
 */
export const listed: AstroIntegration = {
  name: 'listed',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const { redirects } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as { redirects: { source: string; destination: string }[] };
      const files = readdirSync(dir, { recursive: true }).map(String).map((f) => f.replaceAll('\\', '/')).filter((f) => statSync(new URL(f, dir)).isFile()).sort();
      const keeper = files.filter((f) => /^_astro\/keeper-[^/]+\.js$/.test(f));
      if (keeper.length !== 1) throw new Error(`There should be one keeper, and there are ${keeper.length}.`);
      const pages: Piece[] = [];
      const parts: Record<Bundle, Piece[]> = { house: [], engines: [], records: [], words: [] };
      const hash = createHash('sha256');
      for (const file of files) {
        if (file === keeper[0]) continue;
        const data = readFileSync(new URL(file, dir));
        // What is written in letters gets packed on its way, like in `serve.ts`.
        const bytes = /\.(html|m?js|css|txt|svg|json|webmanifest)$/.test(file) ? brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length : data.length;
        const bundle = bundleOf(file, bytes);
        if (!bundle) continue;
        const it = { at: `/${file.replace(/(^|\/)index\.html$/, '$1')}`, bytes };
        if (file.startsWith('_astro/')) parts[bundle].push(it);
        else pages.push(it);
        hash.update(file).update(data);
      }
      const list: List = { version: hash.digest('hex').slice(0, 12), base: '/', pages, parts, moved: Object.fromEntries(redirects.map(({ source, destination }) => [source, destination])) };
      const text = JSON.stringify(list);
      writeFileSync(new URL('pocket.json', dir), text);
      renameSync(new URL(keeper[0]!, dir), new URL('sw.js', dir));
      writeFileSync(new URL('sw.js', dir), `self.LIST=${text};\n${readFileSync(new URL('sw.js', dir), 'utf8')}`);
    },
  },
};
