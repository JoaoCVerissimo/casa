import type { Line } from '../../server/line.ts';
import { isCard, PACK } from '../sueca/round.ts';
import { answer as knock, basics, deal as dealAt, dealerOf, type Dealer, type Kept, type Played } from '../table/server.ts';
import { begin, bound, fresh, got, leave, play, rest, seatOf, sit, tick, trumpOf, type Game } from './game.ts';
import { SEATS } from './round.ts';
import type { Ask, Reply, State } from './wire.ts';

/** The small server behind the table for Bisca. `api/bisca.ts` is where Vercel starts it, and `scripts/doors.ts` does the same at home. */

export const dealer: Dealer = dealerOf(PACK);

/** What somebody gets to know: what lies on the table, and their own cards. The pack stays here. */
export function seen(table: string, { version, game }: Kept<Game>, id: string, now: number): State {
  const me = seatOf(game, id);
  const { phase, round, plays, dealer, until, score, matches, won, news } = game;
  return {
    table, version, phase, round, plays, dealer, score, matches, won, news, me,
    trump: trumpOf(game),
    left: until ? Math.max(0, until - now) : 0,
    chairs: game.seats.map((p) => p && { name: p.name, away: p.away > 0 }),
    got: me >= 0 ? got(game, me) : [],
    bound: bound(game, id),
  };
}

const whole = (it: unknown): boolean => Number.isInteger(it) && (it as number) >= 0;
export function isAsk(it: unknown): it is Ask {
  const ask = basics(it);
  if (!ask) return false;
  if (ask.do === 'play') return whole(ask.round) && whole(ask.step) && isCard(ask.card);
  if (ask.do === 'sit') return ask.seat === undefined || (whole(ask.seat) && (ask.seat as number) < SEATS);
  return ['open', 'look', 'begin', 'leave', 'rest', 'back'].includes(ask.do as string);
}

const bisca: Played<Game, Exclude<Ask, { do: 'open' }>, State> = {
  name: 'bisca',
  isAsk,
  fresh(id, name) {
    const game = fresh();
    sit(game, id, name, 0, 0);
    return game;
  },
  tick,
  change(game, ask, id, now, shuffle) {
    if (ask.do === 'sit') return sit(game, id, ask.name, ask.seat ?? -1, now);
    const seat = seatOf(game, id);
    if (seat < 0) return false;
    switch (ask.do) {
      case 'play': return play(game, seat, ask.round, ask.step, ask.card, now);
      case 'begin': return begin(game, now, shuffle);
      case 'leave': return leave(game, seat, now);
      case 'rest': return rest(game, seat, true, now);
      case 'back': return rest(game, seat, false, now);
      default: return false;
    }
  },
  seen,
};

export const deal = (ask: Ask, line: Line, by: Dealer = dealer): Promise<Reply> => dealAt(bisca, ask, line, by);
export const answer = (request: Request, line: Line | null): Promise<Response> => knock(bisca, request, line, dealer);
