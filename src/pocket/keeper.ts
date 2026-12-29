import { pageOf, piece, wayOf, type List } from './list';
import { choose, chosen, pack, page, part, tidy } from './pack';

/**
 * The keeper stays in the browser of whoever has taken the key, and answers when the internet doesn't. Nobody else ever
 * gets one. Browsers call this a service worker. `scripts/finish.ts` puts the list in front of it and calls it `/sw.js`.
 */

/* What there is in here and nowhere else. */
interface Later extends Event {
  waitUntil(it: Promise<unknown>): void;
}
interface Ask extends Later {
  readonly request: Request;
  readonly preloadResponse: Promise<Response | undefined>;
  respondWith(it: Promise<Response>): void;
}
interface Keeper {
  readonly LIST: List;
  readonly registration: ServiceWorkerRegistration;
  readonly clients: { claim(): Promise<void> };
  addEventListener(what: 'install' | 'activate', act: (e: Later) => void): void;
  addEventListener(what: 'fetch', act: (e: Ask) => void): void;
}
const me = self as unknown as Keeper;
const { LIST } = me;

/** How long a page may take to arrive, before somebody gets the one that is here, in milliseconds. */
const PATIENCE = 3000;

// Once a new version is online, all of it has to be here before anybody gets it. The browser starts this again if that does not work.
me.addEventListener('install', (e) => e.waitUntil((async () => {
  const bundles = await chosen();
  if (!bundles) await choose([]);
  await pack(LIST, bundles ?? []);
})()));

// By now nobody is in the old one any more.
me.addEventListener('activate', (e) => e.waitUntil((async () => {
  await tidy(LIST, (await chosen()) ?? []);
  // Starting a keeper takes a moment, and a page does not have to wait for that.
  await me.registration.navigationPreload?.enable();
  await me.clients.claim();
})()));

/** With internet, a page is always the newest one. Without, or if it takes too long, it is the one that is here. */
async function go(e: Ask): Promise<Response> {
  const here = () => page(LIST, pageOf(new URL(e.request.url).pathname, LIST));
  const fresh = (async () => (await e.preloadResponse) ?? fetch(e.request))();
  // It may still arrive after all, and then nobody is there to hear that it did not.
  e.waitUntil(fresh.catch(() => undefined));
  const late = new Promise<undefined>((done) => setTimeout(done, PATIENCE));
  const first = await Promise.race([fresh.catch(() => undefined), late]);
  // A server in trouble is as good as none. If it says that there is no such page, that is an answer.
  if (first && first.status < 500) return first;
  return (await here()) ?? fresh;
}

/** Parts never change, so the one that is here is the right one. */
async function get({ request }: Ask): Promise<Response> {
  const it = await part(LIST, new URL(request.url).pathname);
  if (!it) return fetch(request);
  const range = request.headers.get('range');
  if (!range) return it;
  const all = await it.blob();
  const some = piece(range, all.size);
  if (some === null) return new Response(all, { headers: it.headers });
  if (some === false) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${all.size}` } });
  const [a, b] = some;
  return new Response(all.slice(a, b + 1), {
    status: 206,
    headers: { 'content-type': it.headers.get('content-type') ?? '', 'content-range': `bytes ${a}-${b}/${all.size}`, 'content-length': String(b + 1 - a), 'accept-ranges': 'bytes' },
  });
}

me.addEventListener('fetch', (e) => {
  const way = wayOf(e.request, LIST, location.origin);
  if (way) e.respondWith(way === 'page' ? go(e) : get(e));
});
