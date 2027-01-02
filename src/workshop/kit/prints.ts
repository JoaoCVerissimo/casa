import { md5, sha1 } from '@noble/hashes/legacy.js';
import { sha256, sha384, sha512 } from '@noble/hashes/sha2.js';

/**
 * Fingerprints of a text or a file. Browsers can make most of them, but they want the whole file in the memory for that,
 * and none of them knows MD5. This reads a file slice by slice, once for all of them.
 */
const MAKERS = { 'SHA-256': sha256, 'SHA-384': sha384, 'SHA-512': sha512, 'SHA-1': sha1, MD5: md5 };
export type Print = keyof typeof MAKERS;
/** Whether it still keeps its promise: that nobody can make another file with the same fingerprint. */
export const PRINTS: readonly { name: Print; broken: boolean }[] = (Object.keys(MAKERS) as Print[]).map((name) => ({ name, broken: name === 'MD5' || name === 'SHA-1' }));

const SLICE = 4e6;
const hex = (bytes: Uint8Array) => Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('');

export async function printsOf(file: Blob, report: (share: number) => void = () => {}): Promise<Record<Print, string>> {
  const all = PRINTS.map(({ name }) => [name, MAKERS[name].create()] as const);
  for (let at = 0; at < file.size; at += SLICE) {
    const part = new Uint8Array(await file.slice(at, at + SLICE).arrayBuffer());
    for (const [, it] of all) it.update(part);
    report(Math.min(1, (at + SLICE) / file.size));
  }
  return Object.fromEntries(all.map(([name, it]) => [name, hex(it.digest())])) as Record<Print, string>;
}

/** What is left of a fingerprint that somebody has copied from a page: no spaces, no colons, no name of a file, no `sha256:`. */
export function bare(text: string): string {
  const it = text.trim().replace(/^(sha-?\d+|md5)\s*[:=-]\s*/i, '');
  // Programs write the name of the file behind it.
  const first = /^([\da-f]{32,128})\s+\*?\S/i.exec(it);
  return (first && [32, 40, 64, 96, 128].includes(first[1]!.length) ? first[1]! : it.replace(/[\s:-]/g, '')).toLowerCase();
}

/** Which of them it is. Null when it is none of them, and undefined when it is no fingerprint at all. */
export function which(text: string, prints: Record<Print, string>): Print | null | undefined {
  const it = bare(text);
  const long = PRINTS.find(({ name }) => prints[name].length === it.length);
  if (!long || /[^\da-f]/.test(it)) return undefined;
  return prints[long.name] === it ? long.name : null;
}
