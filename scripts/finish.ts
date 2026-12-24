import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import type { AstroIntegration } from 'astro';
import { guarded as guard } from '../src/lib/guard.ts';

/** What still has to happen to the site once Astro has built it. `astro.config.ts` names these in the order they go. */

const pagesIn = (dir: URL) => readdirSync(dir, { recursive: true }).map(String).filter((file) => file.endsWith('.html')).map((file) => new URL(file, dir));

/**
 * The large parts of the workshop (15 and 32 MB) become a third of their size. Many servers would do that by themselves,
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

/** Every page tells the browser whom it may talk to. This has to be the last one, because it knows the scripts by their looks. */
export const guarded: AstroIntegration = {
  name: 'guarded',
  hooks: {
    'astro:build:done': ({ dir }) => {
      for (const file of pagesIn(dir)) writeFileSync(file, guard(readFileSync(file, 'utf8')));
    },
  },
};
