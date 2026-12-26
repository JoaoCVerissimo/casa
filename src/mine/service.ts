import { answer as knock } from '../server/door.ts';
import type { Line } from '../server/line.ts';
import { addressOf, fits, isProof, Wrong, type House } from '../server/lock.ts';
import { LONG, type Ask, type Reply } from './wire.ts';

/**
 * The other end of the trunk: the place where what whoever lives here keeps lies until their next device asks for it. It
 * is locked before it gets here, so this side only knows how large it is, and when it came.
 *
 * Every time something is put in, it gets the next number, and nobody can use a number twice. So if two devices put
 * something in at the same moment, the second one hears about it, and has a look at what the first one has brought.
 */

const TRUNK = 'trunk';
/** Whoever does not come by for that long, in seconds, finds it empty. Their devices still have everything. */
export const YEAR = 400 * 24 * 3600;
/** So many of the older ones stay, for whoever is just about to read one of them. */
const OLD = 2;

export function isAsk(it: unknown): it is Ask {
  const ask = it as Record<string, unknown>;
  const count = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0;
  if (ask.do === 'lock') return true;
  if (!isProof(ask.proof)) return false;
  return ask.do === 'empty' || (ask.do === 'look' && count(ask.have)) || (ask.do === 'put' && count(ask.after) && typeof ask.text === 'string' && ask.text.length > 0 && ask.text.length <= LONG && /^[\w-]+$/.test(ask.text));
}

async function numbers(line: Line): Promise<number[]> {
  const [names] = await line(['HKEYS', TRUNK]);
  return (names as string[]).map(Number).sort((a, b) => b - a);
}
async function put(line: Line, at: number, text: string, old: number[]): Promise<Reply> {
  const [first] = await line(['HSETNX', TRUNK, at, text], ['EXPIRE', TRUNK, YEAR]);
  if (Number(first) !== 1) return { why: 'old' };
  if (old.length) await line(['HDEL', TRUNK, ...old]);
  return { at };
}

export async function deal(ask: Exclude<Ask, { do: 'lock' }>, line: Line): Promise<Reply> {
  for (;;) {
    const all = await numbers(line);
    const newest = all[0] ?? 0;
    if (ask.do === 'put') return newest === ask.after ? put(line, newest + 1, ask.text, all.slice(OLD)) : { why: 'old' };
    if (ask.do === 'empty') {
      // The empty one has a number as well. That is how the other devices hear about it.
      const did = await put(line, newest + 1, '', all);
      if ('at' in did) return did;
      continue;
    }
    if (!newest || newest === ask.have) return { at: newest };
    const [text] = await line(['HGET', TRUNK, newest]);
    // Somebody may just have put in a few new ones, and cleared this one away.
    if (typeof text === 'string') return { at: newest, text };
  }
}

const wrong = new Wrong();
export const answer = (request: Request, line: Line | null, house: House | null, tries = wrong): Promise<Response> =>
  knock(request, { name: 'The trunk', line, long: LONG + 1000 }, async (it, line): Promise<Reply | null> => {
    if (!isAsk(it)) return null;
    if (it.do === 'lock') return { lock: house && { salt: house.salt, rounds: house.rounds } };
    const may = await fits(house, it.proof, tries, addressOf(request));
    return may === 'in' ? deal(it, line) : { why: may };
  });
