import type { Line } from '../../server/line.ts';
import { answer as knock, basics, deal as dealAt, dealerOf, type Dealer, type Kept, type Played } from '../table/server.ts';
import { act, begin, buy, fresh, leave, owes, range, rest, seatOf, sit, tick, type Game } from './game.ts';
import type { Ask, Reply, State } from './wire.ts';

/** The small server behind the poker table. `api/poker.ts` is where Vercel starts it, and `scripts/doors.ts` does the same at home. */

export const dealer: Dealer = dealerOf(Array.from({ length: 52 }, (_, i) => i));

/* What somebody gets to know --------------------------------------------------------------------- */

export function seen(table: string, { version, game }: Kept<Game>, id: string, now: number): State {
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

export function isAsk(it: unknown): it is Ask {
  const ask = basics(it);
  if (!ask) return false;
  if (ask.do === 'act') return Number.isInteger(ask.step) && Number.isInteger(ask.to) && ['fold', 'check', 'call', 'raise'].includes(ask.move as string);
  return ['open', 'sit', 'look', 'begin', 'leave', 'rest', 'back', 'buy'].includes(ask.do as string);
}

const poker: Played<Game, Exclude<Ask, { do: 'open' }>, State> = {
  name: 'poker',
  isAsk,
  fresh(id, name) {
    const game = fresh();
    sit(game, id, name);
    return game;
  },
  tick,
  change(game, ask, id, now, shuffle) {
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
  },
  seen,
};

export const deal = (ask: Ask, line: Line, by: Dealer = dealer): Promise<Reply> => dealAt(poker, ask, line, by);
export const answer = (request: Request, line: Line | null): Promise<Response> => knock(poker, request, line, dealer);
