import { createHash, randomInt } from 'node:crypto';
import { answer as knock } from '../../server/door.ts';
import { count, DAY, pairs, type Line } from '../../server/line.ts';
import { act, begin, buy, fresh, leave, owes, range, rest, seatOf, sit, tick, type Game, type Shuffle } from './game.ts';
import { CODE, KEY, NAME, named, type Ask, type Reply, type State } from './wire.ts';

/**
 * The small server behind the poker table. It shuffles, deals, and keeps the cards to itself: whoever asks only gets sent
 * what they would see if they sat there. `api/poker.ts` is where Vercel starts it, and `scripts/doors.ts` does the same at home.
 */

/** How many tables get opened in a day, for everybody together. */
export const TABLES = 60;
/** What somebody asks for fits on a postcard. */
const LONG = 300;
/** Letters and digits that can't be mistaken for each other, in case somebody has to read them out loud. */
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';

export interface Dealer {
  now(): number;
  shuffle: Shuffle;
  code(): string;
}
/** With dice that nobody can predict. Every order of the pack is as likely as every other one. */
export const dealer: Dealer = {
  now: Date.now,
  shuffle() {
    const pack = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
      const k = randomInt(i + 1);
      [pack[i], pack[k]] = [pack[k]!, pack[i]!];
    }
    return pack;
  },
  code: () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join(''),
};

/** Only what somebody can recognise a key by gets written down, and not the key itself. */
const print = (key: string) => createHash('sha256').update(key).digest('hex').slice(0, 32);

/* Where the tables are kept -------------------------------------------------------------------- */

const at = (table: string) => `poker:${table}`;
interface Kept {
  version: number;
  game: Game;
}

async function read(line: Line, table: string): Promise<Kept | null> {
  const all = pairs((await line(['HGETALL', at(table)]))[0]);
  const last = all.sort(([a], [b]) => Number(b) - Number(a))[0];
  return last ? { version: Number(last[0]), game: JSON.parse(last[1]) as Game } : null;
}

/**
 * Writes down how things are now, as a slip of its own with the next number, and says whether that worked. If two people
 * do something at the same moment, only one of them gets that number. The one before stays for whoever is reading it, and
 * the ones before that go away. Whoever is so late that their number has gone away already finds higher ones there.
 */
async function write(line: Line, table: string, { version, game }: Kept): Promise<boolean> {
  const name = at(table);
  const [first, , all] = await line(['HSETNX', name, String(version), JSON.stringify(game)], ['HDEL', name, String(version - 2)], ['HKEYS', name], ['EXPIRE', name, DAY]);
  return first === 1 && !(all as string[]).some((it) => Number(it) > version);
}

/* What somebody gets to know --------------------------------------------------------------------- */

export function seen(table: string, { version, game }: Kept, id: string, now: number): State {
  const me = seatOf(game, id);
  const { phase, hand, step, button, turn, until, board, shown, won, news } = game;
  return {
    table, version, phase, hand, step, button, turn, board, won, news, me,
    left: until ? Math.max(0, until - now) : 0,
    chairs: game.seats.map((p, i) => p && !p.left || p?.put ? {
      name: p.name, chips: p.chips, bet: p.bet, plays: p.cards.length > 0 && !p.folded, folded: p.folded, away: p.away > 0 || p.left, bought: p.bought,
      cards: i === me || (shown && !p.folded) ? p.cards : [],
    } : null),
    pot: phase === 'play' ? game.seats.reduce((sum, p) => sum + (p?.put ?? 0), 0) : won.reduce((sum, w) => sum + w.chips, 0),
    may: phase === 'play' && turn === me && me >= 0 ? { owes: owes(game, me), raise: range(game, me) } : null,
  };
}

/** Whether something is a question at all. It comes from outside, so it could be anything. */
export function isAsk(it: unknown): it is Ask {
  if (typeof it !== 'object' || it === null) return false;
  const ask = it as Record<string, unknown>;
  if (typeof ask.key !== 'string' || !KEY.test(ask.key)) return false;
  const name = typeof ask.name === 'string' && NAME.test(ask.name) && named(ask.name) === ask.name;
  if (ask.do === 'open') return name;
  if (typeof ask.table !== 'string' || !CODE.test(ask.table)) return false;
  if (ask.do === 'sit') return name;
  if (ask.do === 'act') return Number.isInteger(ask.step) && Number.isInteger(ask.to) && ['fold', 'check', 'call', 'raise'].includes(ask.move as string);
  return ['look', 'begin', 'leave', 'rest', 'back', 'buy'].includes(ask.do as string);
}

/** Does what somebody asks for, if they may. Says whether anything has come of it. */
function change(game: Game, ask: Exclude<Ask, { do: 'open' }>, id: string, now: number, shuffle: Shuffle): boolean {
  if (ask.do === 'sit') return sit(game, id, ask.name);
  const seat = seatOf(game, id);
  if (seat < 0) return false;
  switch (ask.do) {
    case 'act': return act(game, seat, ask.step, ask.move, ask.to, now);
    case 'begin': return begin(game, now, shuffle);
    case 'leave': return leave(game, seat, now);
    case 'rest': return rest(game, seat, true, now);
    case 'back': return rest(game, seat, false, now);
    case 'buy': return buy(game, seat);
    default: return false;
  }
}

export async function deal(ask: Ask, line: Line, { now: clock, shuffle, code }: Dealer = dealer): Promise<Reply> {
  const id = print(ask.key);
  if (ask.do === 'open') {
    if ((await count(line, 'poker', clock())) > TABLES) return { why: 'full' };
    const kept: Kept = { version: 1, game: fresh() };
    sit(kept.game, id, ask.name);
    // There are so many codes that this hardly ever happens. But then somebody else is sitting there.
    for (let tries = 0; tries < 4; tries++) {
      const table = code();
      if (await write(line, table, kept)) return seen(table, kept, id, clock());
    }
    return { why: 'full' };
  }
  // Whoever was slower than somebody else looks again at what there is now.
  for (let tries = 0; tries < 6; tries++) {
    const kept = await read(line, ask.table);
    if (!kept) return { why: 'gone' };
    const now = clock();
    const { game, version } = kept;
    let news = false;
    while (tick(game, now, shuffle)) news = true;
    if (change(game, ask, id, now, shuffle)) news = true;
    if (!news) return seen(ask.table, kept, id, now);
    const next = { version: version + 1, game };
    if (await write(line, ask.table, next)) return seen(ask.table, next, id, now);
  }
  throw new Error('Too many people at once.');
}

/** The same for the internet. Without a line to the database there are no tables, and it says so. */
export const answer = (request: Request, line: Line | null): Promise<Response> => knock(request, { name: 'The poker table', line, long: LONG }, async (it, line) => (isAsk(it) ? deal(it, line) : null));
