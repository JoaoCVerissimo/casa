import { bring } from '../lib/bring';
import { BUNDLES, wanted, weight, type Bundle, type List, type Piece } from './list';

/** Where the house lies in somebody's browser. The page packs it, and later on `keeper.ts` keeps it up to date. */

/** The pages of one version. The next one gets a place of its own, so nobody ever sees half of each. */
export const PAGES = 'casa pages ';
const PARTS = 'casa parts';
/** What somebody has chosen, so that whoever packs the next version knows. */
const CHOICE = 'casa choice';
const NOTE = '/chosen';
const pagesOf = (list: List) => `${PAGES}${list.version}`;
/** So many files at once. */
const HANDS = 6;

/** The site has changed while somebody was packing. */
export class Changed extends Error {}

export async function chosen(): Promise<Bundle[] | null> {
  if (!(await caches.has(CHOICE))) return null;
  const all = (await (await (await caches.open(CHOICE)).match(NOTE))?.json()) as unknown;
  return Array.isArray(all) ? BUNDLES.filter((b) => all.includes(b)) : null;
}
export const choose = async (bundles: readonly Bundle[]): Promise<void> => (await caches.open(CHOICE)).put(NOTE, Response.json(bundles));

const inside = async (cache: Cache) => new Set((await cache.keys()).map(({ url }) => new URL(url).pathname));

/**
 * Brings whatever is not there yet, and says how much of it has come, from 0 to 1. If somebody closes the page, or the
 * connection breaks, everything that has arrived stays, and the next time goes on from there.
 */
export async function pack(list: List, bundles: readonly Bundle[], came: (share: number) => void = () => {}, signal?: AbortSignal): Promise<void> {
  const [pages, parts] = await Promise.all([caches.open(pagesOf(list)), caches.open(PARTS)]);
  const known = new Set(BUNDLES.flatMap((b) => list.parts[b]).map((p) => p.at));
  const [old, had] = await Promise.all([inside(pages), inside(parts)]);
  const all = [...wanted(list, bundles).map((it) => ({ it, to: parts, there: had.has(it.at) })), ...list.pages.map((it) => ({ it, to: pages, there: old.has(it.at) }))];
  const whole = weight(all.map(({ it }) => it));
  let got = weight(all.filter((a) => a.there).map(({ it }) => it));
  const left = all.filter((a) => !a.there);
  came(got / whole);

  async function fetchOne({ it, to }: { it: Piece; to: Cache }): Promise<void> {
    const answer = await bring(it.at);
    // A new version may have gone online in between. Then its pages want parts that are not on this list.
    if (to === pages && it.at.endsWith('/')) for (const [part] of (await answer.clone().text()).matchAll(/[\w/.-]*\/_astro\/[\w.~-]+\.\w+/g)) if (!known.has(part)) throw new Changed(`${it.at} wants ${part}`);
    await to.put(it.at, answer);
    came((got += it.bytes) / whole);
  }
  let trouble: unknown;
  await Promise.all(Array.from({ length: HANDS }, async () => {
    while (left.length && !trouble && !signal?.aborted) await fetchOne(left.shift()!).catch((why) => (trouble ??= why));
  }));
  if (trouble) throw trouble;
  signal?.throwIfAborted();
}

/** Throws away what this version does not need any more. */
export async function tidy(list: List, bundles: readonly Bundle[]): Promise<void> {
  for (const name of await caches.keys()) if (name.startsWith(PAGES) && name !== pagesOf(list)) await caches.delete(name);
  const keep = new Set(wanted(list, bundles).map((p) => p.at));
  const parts = await caches.open(PARTS);
  for (const at of await inside(parts)) if (!keep.has(at)) await parts.delete(at);
}

/** Throws all of it away. */
export async function unpack(): Promise<void> {
  for (const name of await caches.keys()) if (name.startsWith('casa ')) await caches.delete(name);
}

export const page = async (list: List, at: string): Promise<Response | undefined> => (await caches.open(pagesOf(list))).match(at);
export async function part(list: List, at: string): Promise<Response | undefined> {
  return (await (await caches.open(PARTS)).match(at)) ?? page(list, at);
}
