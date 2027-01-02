import { called, SUITS, suit, type Card } from '../../games/patience/rules';
import { and } from '../../lib/written';
import { many } from '../sueca/words';
import { HOUSE, type Said } from './game';
import { CARDS, DRAWS, MATCH, other, result, stock, type Round, type Standing } from './round';
import type { State } from './wire';

/** Everything there is to say about a round of Bisca, for whoever can't see the table, or has just looked away. */

const large = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

/** Who sits there. In the middle of a sentence, the cook is not written with a large letter. */
export const nameOf = ({ chairs, me }: State, seat: number, first = false): string => {
  const name = seat === me ? 'you' : (chairs[seat]?.name ?? HOUSE[seat]!.replace('The', 'the'));
  return first ? large(name) : name;
};
/** “Ana wins”, but “you win”. */
const s = (state: State, seat: number, does: string) => `${nameOf(state, seat, true)} ${does}${seat === state.me ? '' : 's'}`;

/** How a round went. */
export function outcome(state: State, round: Round): string {
  const { winner, points } = result(round);
  if (winner === null) return 'Sixty points each, so nobody wins.';
  return `${nameOf(state, winner, true)} ${winner === state.me ? 'have' : 'has'} ${points[winner as 0 | 1]} of the 120 points, and that is ${state.won === winner ? 'the match' : 'worth a game'}.`;
}

/** How the match stands. Whoever reads this comes first. */
export const score = (state: State): string => {
  const first = Math.max(0, state.me);
  if (!state.score[0] && !state.score[1]) return `Nobody has won a game yet. ${large(many(MATCH, 'game'))} win the match.`;
  return `${[first, other(first)].map((seat) => `${nameOf(state, seat, true)}: ${many(state.score[seat as 0 | 1], 'game')}.`).join(' ')} ${large(many(MATCH, 'game'))} win the match.`;
};

/** What is left to draw after so many tricks. Everybody can see that, and has to think about it in the end. */
export function left(trump: Card, tricks: number): string {
  const { length } = stock(tricks);
  if (!length) return CARDS / 2 - tricks > 0 ? 'The stock is gone, so nobody draws any more.' : '';
  return length === 2 ? `Two cards are left: one that nobody knows, and the ${called(trump)}. Whoever wins this trick gets the first one.` : `${length} cards are left to draw. The last one is the ${called(trump)}.`;
}

export interface Seen {
  round: Round;
  now: Standing;
  /** Whether it is up to whoever reads this. */
  mine: boolean;
  /** Both cards are on the table, and nobody has taken them yet. */
  full: boolean;
  /** So many tricks have been taken away, and after most of them, this is what somebody has drawn. */
  swept: number;
  drawn: Card | undefined;
  /** The round is over, and everybody has seen how. */
  over: boolean;
  /** Everybody has seen everything there is, so now it is up to somebody. */
  done: boolean;
}

/** How things are, in a sentence or two. */
export function standingOf(state: State, { round, now, mine, full, swept, drawn, over, done }: Seen): string {
  const { phase, chairs, me } = state;
  const chair = chairs[me];
  const others = chairs.flatMap((c, i) => (c && i !== me ? [c.name] : []));
  if (phase === 'before') {
    if (!chair) return others.length ? `${and(others)} ${others.length === 1 ? 'is' : 'are'} at this table.${others.length < chairs.length ? ' There is room for you.' : ''}` : 'Nobody is at this table any more.';
    if (chair.away) return 'The house plays for you until you are back.';
    return others.length ? 'Whoever wants to can deal.' : 'Nobody else is here yet. The house plays until somebody comes, so you can deal whenever you like.';
  }
  if (over) return `${outcome(state, round)} The next ${state.won === null ? 'round' : 'match'} begins in a moment.`;
  const trick = now.tricks.at(-1);
  if (full) return `The trick goes to ${nameOf(state, trick!.winner)}.`;
  const lies = round.plays.length % 2 ? trick!.cards[0] : undefined;
  const draws = swept > 0 && swept <= DRAWS && drawn !== undefined ? ` You have drawn the ${called(drawn)}.` : '';
  if (mine) return lies === undefined ? `Your turn.${draws} You lead, with any card you like.` : `Your turn. On the table: the ${called(lies)}.${draws} You can play anything.`;
  const waits = done && now.turn >= 0 && now.turn !== me ? ` ${nameOf(state, now.turn, true)} is thinking.` : '';
  if (!round.plays.length) return `${s(state, state.dealer, 'deal')}. Trumps are ${SUITS[suit(round.trump)]}, by the ${called(round.trump)}.${waits}`;
  if (lies === undefined) return `The trick goes to ${nameOf(state, trick!.winner)}.${draws}${waits}`;
  return `${s(state, trick!.first, 'play')} the ${called(lies)}.${waits}`;
}

/** What somebody has done, for the list of what has happened. `me` is the name of whoever reads this. */
export function told({ who, what, much }: Said, me: string): string {
  const mine = who === me && !!me;
  const does = (one: string, i: string) => `${mine ? 'You' : who} ${mine ? i : one}`;
  switch (what) {
    case 'sits': return `${does('sits', 'sit')} down.`;
    case 'moves': return `${does('takes', 'take')} the other chair.`;
    case 'leaves': return `${does('gets', 'get')} up and ${mine ? 'leave' : 'leaves'}.`;
    case 'late': return `${does('does', 'do')} not answer in time. The house goes on.`;
    case 'deal': return `Round ${much}.`;
  }
}
