import { createHash, randomInt } from 'node:crypto';
import { answer as knock } from '../../server/door.ts';
import type { Line } from '../../server/line.ts';
import { referees } from './referee.ts';
import { tables, type Store } from './store.ts';
import { KEY, TABLE, type Ask, type Reply, type Seat, type State } from './wire.ts';

/**
 * The small server that two people need to play with each other: it keeps their table, and only lets the one move whose
 * turn it is. `api/table.ts` is where Vercel starts it, and `scripts/doors.ts` does the same at home.
 *
 * It costs nothing up to a point, and past that point the whole house would be closed until the end of the month. So it
 * does as little as it can, and there is an end to everything: to the tables of a day, and to the moves of a game.
 */

/** How many tables get laid in a day, for everybody together. The tests that go through the real house need a few dozen. */
export const TABLES = 100;
/** What somebody asks for fits on a postcard. */
const LONG = 400;

/** Letters and digits that can't be mistaken for each other, in case somebody has to read it out loud. */
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
const fresh = () => Array.from({ length: 16 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
/** Only what somebody can recognise a key by gets written down, and not the key itself. */
const print = (key: string) => createHash('sha256').update(key).digest('hex');

const SEATS = [1, -1] as const;
const chair = (seat: Seat) => `chair ${seat}`;
const step = (n: number) => `move ${n}`;

type Slips = Record<string, string>;

function movesOf(slips: Slips): string[] {
  const all: string[] = [];
  for (let text = slips[step(0)]; text; text = slips[step(all.length)]) all.push(text);
  return all;
}

/** What somebody gets to know about a table. */
function seen(table: string, slips: Slips, key: string): State {
  return {
    table,
    game: slips.game as State['game'],
    moves: movesOf(slips),
    seat: SEATS.find((s) => slips[chair(s)] === print(key)) ?? 0,
    free: SEATS.find((s) => !slips[chair(s)]) ?? 0,
    stopped: (Number(slips.stop) || 0) as State['stopped'],
    next: slips.next ?? '',
  };
}

/** Whether something is a question at all. It comes from outside, so it could be anything. */
export function isAsk(it: unknown): it is Ask {
  if (typeof it !== 'object' || it === null) return false;
  const ask = it as Record<string, unknown>;
  if (typeof ask.key !== 'string' || !KEY.test(ask.key)) return false;
  if (ask.do === 'open') return Object.hasOwn(referees, String(ask.game)) && (ask.seat === 1 || ask.seat === -1);
  if (typeof ask.table !== 'string' || !TABLE.test(ask.table)) return false;
  if (ask.do === 'play') return Number.isInteger(ask.n) && typeof ask.move === 'string' && ask.move.length < 40;
  return ask.do === 'look' || ask.do === 'sit' || ask.do === 'stop' || ask.do === 'again';
}

/** Does what somebody asks for, if they may, and says how things are now. */
export async function deal(ask: Ask, store: Store): Promise<Reply> {
  const lay = async (slips: Slips): Promise<string | null> => {
    if ((await store.count('tables')) > TABLES) return null;
    const table = fresh();
    await store.lay(table, slips);
    return table;
  };

  if (ask.do === 'open') {
    const slips = { game: ask.game, [chair(ask.seat)]: print(ask.key) };
    const table = await lay(slips);
    return table ? seen(table, slips, ask.key) : { why: 'full' };
  }

  const { table, key } = ask;
  let slips = await store.read(table);
  if (!Object.hasOwn(referees, slips.game ?? '')) return { why: 'gone' };
  const { game, moves, seat, free, stopped, next } = seen(table, slips, key);
  const referee = referees[game];
  /** If somebody else was faster, what they have done counts. */
  const put = async (name: string, text: string) => {
    slips = (await store.put(table, name, text)) ? { ...slips, [name]: text } : await store.read(table);
  };

  if (ask.do === 'sit') {
    if (!seat && free) await put(chair(free), print(key));
  } else if (ask.do === 'play') {
    // Whoever did not hear the answer asks again. Then the move is there already, and nothing happens.
    if (seat && !stopped && ask.n === moves.length && ask.n < referee.most && referee.turn(moves) === seat && referee.may(moves, ask.move)) await put(step(ask.n), ask.move);
  } else if (ask.do === 'stop') {
    if (seat && !stopped && !referee.over(moves)) await put('stop', String(seat));
  } else if (ask.do === 'again') {
    if (seat && !next && (stopped || moves.length >= referee.most || referee.over(moves))) {
      const other: Slips = { game };
      for (const s of SEATS) if (slips[chair(s)]) other[chair(-s as Seat)] = slips[chair(s)]!;
      const to = await lay(other);
      if (!to) return { why: 'full' };
      await put('next', to);
    }
  }
  return seen(table, slips, key);
}

/** The same for the internet. Without a line to the database there are no tables, and it says so. */
export const answer = (request: Request, line: Line | null): Promise<Response> => knock(request, { name: 'The tables', line, long: LONG }, async (it, line) => (isAsk(it) ? deal(it, tables(line)) : null));
