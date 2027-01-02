/** Somebody has answered, but not with what was asked for. */
export class Refusal extends Error {
  constructor(who: string, readonly status: number) {
    super(`${who} said ${status}`);
  }
}

async function sent(url: string, seconds: number): Promise<Response> {
  const answer = await fetch(url, { signal: AbortSignal.timeout(seconds * 1000), credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!answer.ok) throw new Refusal(new URL(url).host, answer.status);
  return answer;
}
/** Asks a server for something, and gives up after a while. */
export const ask = async <T>(url: string, seconds = 12): Promise<T> => (await (await sent(url, seconds)).json()) as T;
/** The same for something that is only text. */
export const read = async (url: string, seconds = 12): Promise<string> => (await sent(url, seconds)).text();

/** An answer, and when it came. */
export interface Kept<T> {
  at: number;
  it: T;
  /** Nobody answered just now. This is what they said the last time. */
  old?: true;
}
/** How long nobody gets asked again after they have refused, in milliseconds. */
const SULK = 15 * 60_000;

const asking = new Map<string, Promise<Kept<unknown>>>();
const place = (name: string) => `asked:${name}`;
function kept<T>(name: string): (Kept<T> & { not?: number }) | null {
  try {
    return JSON.parse(localStorage.getItem(place(name)) ?? 'null') as Kept<T> | null;
  } catch {
    return null;
  }
}
function keep(name: string, what: object): void {
  try {
    localStorage.setItem(place(name), JSON.stringify(what));
  } catch {
    // There is no room for it, or nobody may keep anything. Then we ask again the next time.
  }
}

/**
 * Asks, and keeps the answer in this browser for some minutes, even if somebody closes the page in between. Some
 * servers answer everybody for free, but only a few times an hour. `minutes` can depend on what they said the last time.
 * The name says which form the answer has: whoever changes what is in it, changes that as well.
 */
export function sparing<T>(name: string, minutes: number | ((it: T) => number), get: () => Promise<T>, now = Date.now): Promise<Kept<T>> {
  const before = kept<T>(name);
  const long = (it: T) => (typeof minutes === 'function' ? minutes(it) : minutes) * 60_000;
  if (before && 'it' in before && before.at > now() - long(before.it) && before.at <= now() + 60_000) return Promise.resolve({ at: before.at, it: before.it });
  const on = asking.get(name) as Promise<Kept<T>> | undefined;
  if (on) return on;
  const go = async (): Promise<Kept<T>> => {
    try {
      if (before?.not && before.not > now()) throw new Error(`${name} does not want to be asked right now.`);
      const it = await get();
      const got = { at: now(), it };
      keep(name, got);
      return got;
    } catch (why) {
      // Whoever has had enough of us gets some rest.
      if (why instanceof Refusal && (why.status === 429 || why.status === 403 || why.status >= 500)) keep(name, { ...before, not: now() + SULK });
      if (before && 'it' in before) return { at: before.at, it: before.it, old: true };
      throw why;
    }
  };
  // Not right away: otherwise it might be over before anybody has written down that it is going on.
  const it = Promise.resolve().then(go).finally(() => asking.delete(name));
  asking.set(name, it);
  return it;
}
