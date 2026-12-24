/**
 * Who answers at the door: still the `same` house that they came into, a `new` one, or `nobody`. Every part of the house is
 * called after what is in it. So when something has changed, the page asks for another script, and some of the old parts
 * are not there any more.
 */
export async function knock(): Promise<'same' | 'new' | 'nobody'> {
  const mine = document.querySelector('script[type=module][src]')?.getAttribute('src');
  try {
    const page = await fetch(location.pathname, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (!page.ok) return 'nobody';
    return !mine || (await page.text()).includes(mine) ? 'same' : 'new';
  } catch {
    return 'nobody';
  }
}

/** Leaves, and comes in again right here. */
export async function comeIn(): Promise<void> {
  // Safari remembers what has not arrived, and would not even ask for it on the next page. Fetching it makes it forget that.
  const all = [...document.querySelectorAll<HTMLLinkElement & HTMLScriptElement>('[rel=modulepreload], [rel=stylesheet], script[src]')].map((it) => it.href || it.src);
  await Promise.allSettled(all.filter((it) => it.startsWith(location.origin)).map((it) => fetch(it, { signal: AbortSignal.timeout(6000) })));
  location.reload();
}
