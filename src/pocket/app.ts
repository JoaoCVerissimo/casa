import { BUNDLES, wanted, weight, type Bundle, type List } from './list';
import { choose, chosen, pack, tidy, unpack } from './pack';
import keeper from './keeper.ts?worker&url';

/** The key to the house, as the page knows it: whether somebody has taken it, and what they have with them. */

const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
/** Its address has to stay the same for good, or browsers would never look for a new one. So `scripts/finish.ts` moves it out of the folder where everything has a new name every time. */
const KEEPER = keeper.includes('/_astro/') ? `${base}sw.js` : keeper;

/** Whether this browser can keep a house. Some private windows can't, and `pnpm dev` has no list of what is in it. */
export const able = import.meta.env.PROD && 'serviceWorker' in navigator && 'caches' in globalThis;

const registered = async (): Promise<ServiceWorkerRegistration | undefined> => (able ? navigator.serviceWorker.getRegistration(base) : undefined);
/** What somebody has with them, or null if the key is still here. */
export const taken = async (): Promise<Bundle[] | null> => ((await registered()) ? ((await chosen()) ?? []) : null);

export async function list(): Promise<List> {
  const answer = await fetch(`${base}pocket.json`, { cache: 'no-cache', signal: AbortSignal.timeout(12_000) });
  if (!answer.ok) throw new Error(`The list says ${answer.status}`);
  return (await answer.json()) as List;
}
/** How many bytes travel for each of them. */
export const sizes = (it: List): Record<Bundle, number> => ({
  ...(Object.fromEntries(BUNDLES.map((b) => [b, weight(it.parts[b])])) as Record<Bundle, number>),
  house: weight([...wanted(it, []), ...it.pages]),
});

let working: AbortController | null = null;
const ears = new Set<(share: number | null) => void>();
const say = (share: number | null) => {
  for (const ear of ears) ear(share);
};
/** Somebody wants to know how much of it has come, from 0 to 1, or null once nobody is packing any more. */
export const hear = (ear: (share: number | null) => void): unknown => ears.add(ear);
export const busy = (): boolean => !!working;
export const stop = (): void => working?.abort();

/** Packs the house, and has a keeper stay here. Whoever has it already gets what is missing, and leaves what they do not want any more. */
export async function take(bundles: readonly Bundle[]): Promise<void> {
  if (working) return;
  working = new AbortController();
  const { signal } = working;
  say(0);
  try {
    const it = await list();
    // Without this, a browser that runs out of room may throw it away. Some of them ask, and some decide for themselves.
    void navigator.storage?.persist?.().catch(() => false);
    await pack(it, bundles, say, signal);
    await choose(bundles);
    if (await registered()) return await tidy(it, bundles);
    await navigator.serviceWorker.register(KEEPER, { scope: base });
    await navigator.serviceWorker.ready;
  } finally {
    working = null;
    say(null);
  }
}

/** Puts the key back. Whatever somebody has done in the house, like a workout, is not part of it and stays. */
export async function giveBack(): Promise<void> {
  await (await registered())?.unregister();
  await unpack();
}

/** Whoever starts the house as an app wants it to be there without internet, too. So it comes along by itself, unless every byte costs them something. */
export async function settle(): Promise<void> {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (!able || connection?.saveData || (await taken())) return;
  await take([]).catch(() => undefined);
}
