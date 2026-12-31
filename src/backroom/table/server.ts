import { createHash, randomInt } from 'node:crypto';
import { answer as knock } from '../../server/door.ts';
import { count, DAY, pairs, type Line } from '../../server/line.ts';
import { CODE, KEY, NAME, named, type Common, type Open, type Why } from './wire.ts';

/**
 * How the server keeps the tables in the back room, whatever gets played there. It shuffles, deals, and keeps the cards to
 * itself: whoever asks only gets sent what they would see if they sat there. Nobody keeps time over there either, because
 * a server like that only runs while somebody asks it something. So whoever asks first makes happen what is due.
 */

/** How many tables get opened in a day for one game, for everybody together. */
export const TABLES = 60;
/** What somebody asks for fits on a postcard. */
const LONG = 300;
/** Letters and digits that can't be mistaken for each other, in case somebody has to read them out loud. */
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';

export type Shuffle = () => number[];
export interface Dealer {
  now(): number;
  shuffle: Shuffle;
  code(): string;
}
/** With dice that nobody can predict. Every order of the pack is as likely as every other one. */
export const dealerOf = (cards: readonly number[]): Dealer => ({
  now: Date.now,
  shuffle() {
    const pack = [...cards];
    for (let i = pack.length - 1; i > 0; i--) {
      const k = randomInt(i + 1);
      [pack[i], pack[k]] = [pack[k]!, pack[i]!];
    }
    return pack;
  },
  code: () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join(''),
});

/** Only what somebody can recognise a key by gets written down, and not the key itself. */
const print = (key: string) => createHash('sha256').update(key).digest('hex').slice(0, 32);

/* Where the tables are kept -------------------------------------------------------------------- */

export interface Kept<Game> {
  version: number;
  game: Game;
}
async function read<Game>(line: Line, at: string): Promise<Kept<Game> | null> {
  const all = pairs((await line(['HGETALL', at]))[0]);
  const last = all.sort(([a], [b]) => Number(b) - Number(a))[0];
  return last ? { version: Number(last[0]), game: JSON.parse(last[1]) as Game } : null;
}

/**
 * Writes down how things are now, as a slip of its own with the next number, and says whether that worked. If two people
 * do something at the same moment, only one of them gets that number. The one before stays for whoever is reading it, and
 * the ones before that go away. Whoever is so late that their number has gone away already finds higher ones there.
 */
async function write(line: Line, at: string, { version, game }: Kept<unknown>): Promise<boolean> {
  const [first, , all] = await line(['HSETNX', at, String(version), JSON.stringify(game)], ['HDEL', at, String(version - 2)], ['HKEYS', at], ['EXPIRE', at, DAY]);
  return first === 1 && !(all as string[]).some((it) => Number(it) > version);
}

/* What gets played there ------------------------------------------------------------------------ */

/** What everybody has to say first: a key, and a name or a table that could be one. It comes from outside, so it could be anything. Null if it makes no sense. */
export function basics(it: unknown): Record<string, unknown> | null {
  if (typeof it !== 'object' || it === null) return null;
  const ask = it as Record<string, unknown>;
  if (typeof ask.key !== 'string' || !KEY.test(ask.key)) return null;
  if (ask.do !== 'open' && (typeof ask.table !== 'string' || !CODE.test(ask.table))) return null;
  if ((ask.do === 'open' || ask.do === 'sit') && !(typeof ask.name === 'string' && NAME.test(ask.name) && named(ask.name) === ask.name)) return null;
  return ask;
}

/** A game, as the server sees it. `tick` and `change` say whether anything has come of it. */
export interface Played<Game, Ask extends { do: string; table: string; key: string }, State extends Common> {
  /** What it is called, in the database and in the address. */
  name: string;
  isAsk(it: unknown): it is Ask | Open;
  /** A new table, with whoever has opened it. */
  fresh(id: string, name: string): Game;
  /** Catches up with the clock. */
  tick(game: Game, now: number, shuffle: Shuffle): boolean;
  /** Does what somebody asks for, if they may. */
  change(game: Game, ask: Ask, id: string, now: number, shuffle: Shuffle): boolean;
  /** What somebody gets to know. */
  seen(table: string, kept: Kept<Game>, id: string, now: number): State;
}

export async function deal<Game, Ask extends { do: string; table: string; key: string }, State extends Common>(
  { name, fresh, tick, change, seen }: Played<Game, Ask, State>, ask: Ask | Open, line: Line, { now: clock, shuffle, code }: Dealer,
): Promise<State | { why: Why }> {
  const id = print(ask.key);
  if (!('table' in ask)) {
    if ((await count(line, name, clock())) > TABLES) return { why: 'full' };
    const kept: Kept<Game> = { version: 1, game: fresh(id, ask.name) };
    // There are so many codes that this hardly ever happens. But then somebody else is sitting there.
    for (let tries = 0; tries < 4; tries++) {
      const table = code();
      if (await write(line, `${name}:${table}`, kept)) return seen(table, kept, id, clock());
    }
    return { why: 'full' };
  }
  const at = `${name}:${ask.table}`;
  // Whoever was slower than somebody else looks again at what there is now.
  for (let tries = 0; tries < 6; tries++) {
    const kept = await read<Game>(line, at);
    if (!kept) return { why: 'gone' };
    const now = clock();
    const { game, version } = kept;
    let news = false;
    while (tick(game, now, shuffle)) news = true;
    if (change(game, ask, id, now, shuffle)) news = true;
    if (!news) return seen(ask.table, kept, id, now);
    const next = { version: version + 1, game };
    if (await write(line, at, next)) return seen(ask.table, next, id, now);
  }
  throw new Error('Too many people at once.');
}

/** The same for the internet. Without a line to the database there are no tables, and it says so. */
export const answer = <Game, Ask extends { do: string; table: string; key: string }, State extends Common>(played: Played<Game, Ask, State>, request: Request, line: Line | null, dealer: Dealer): Promise<Response> =>
  knock(request, { name: `The table for ${played.name}`, line, long: LONG }, async (it, line) => (played.isAsk(it) ? deal(played, it, line, dealer) : null));
