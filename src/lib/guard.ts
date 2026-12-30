import { createHash } from 'node:crypto';
import { neighbours } from '../data/neighbours.ts';

/**
 * Tells the browser what a page is allowed to do. It may talk to the neighbours, and to nobody else, whatever may have
 * got into it: a script in an e-book, or a mistake of mine. So when the house says that a file does not leave the
 * computer, nobody has to take my word for it.
 *
 * What the words mean: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
 */
const all = (kind: 'answers' | 'pictures' | 'sounds' | 'scripts' | 'windows') => neighbours.flatMap((it) => it[kind] ?? []);

/** `scripts` are the ones that are written into the page itself. Only those that were there when it was built may run. */
export function policy(scripts: string[]): string {
  const known = [...new Set(scripts)].map((text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`);
  const rules: Record<string, string[]> = {
    'default-src': ["'none'"],
    // The parts of the workshop that are not written in JavaScript need a word of their own.
    'script-src': ["'self'", "'wasm-unsafe-eval'", ...known, ...all('scripts')],
    'worker-src': ["'self'", 'blob:'],
    'connect-src': ["'self'", 'blob:', 'data:', ...all('answers')],
    'img-src': ["'self'", 'blob:', 'data:', ...all('pictures')],
    'media-src': ["'self'", 'blob:', 'data:', ...all('sounds')],
    'font-src': ["'self'"],
    'manifest-src': ["'self'"],
    // Where something is on a page is often worked out while somebody looks at it.
    'style-src': ["'self'", "'unsafe-inline'"],
    'frame-src': all('windows'),
    'base-uri': ["'none'"],
    'form-action': ["'none'"],
  };
  return Object.entries(rules).map(([what, who]) => [what, ...who].join(' ')).join('; ');
}

/** Writes it into a page, before anything else in there. */
export function guarded(page: string): string {
  const scripts = [...page.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(([, text]) => text!);
  const head = /<meta charset="?utf-8"?\s*\/?>/i;
  if (!head.test(page)) throw new Error('This page does not say what its letters are.');
  return page.replace(head, (it) => `${it}<meta http-equiv="Content-Security-Policy" content="${policy(scripts)}">`);
}
