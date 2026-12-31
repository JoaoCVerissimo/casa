import { called, SUITS, suit } from '../../games/patience/rules';
import { and } from '../../lib/written';
import { HOUSE, type Said } from './game';
import { CARDS, MATCH, result, sideOf, type Round, type Side, type Standing } from './round';
import type { State } from './wire';

/** Everything there is to say about a round of Sueca, for whoever can't see the table, or has just looked away. */

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const many = (n: number, one: string, more = `${one}s`): string => `${NUMBERS[n] ?? n} ${n === 1 ? one : more}`;
const large = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

/** Who sits there. In the middle of a sentence, the cook is not written with a large letter. */
export const nameOf = ({ chairs, me }: State, seat: number, first = false): string => {
  const name = seat === me ? 'you' : (chairs[seat]?.name ?? HOUSE[seat]!.replace('The', 'the'));
  return first ? large(name) : name;
};
/** Both of a side. Whoever reads this comes last, or “you” would sound rude. */
export const pair = (state: State, side: Side): string => and([side, side + 2].sort((a, b) => Number(a === state.me) - Number(b === state.me)).map((seat) => nameOf(state, seat)));
/** “Ana wins”, but “you win”, and so do two people. */
const s = (state: State, seat: number, does: string) => `${nameOf(state, seat, true)} ${does}${seat === state.me ? '' : 's'}`;

/** How a round went. */
export function outcome(state: State, round: Round): string {
  const { side, games, points, taken } = result(round, state.extra);
  if (side === null) return `Sixty points each, so nobody wins. The next round is worth ${NUMBERS[state.extra + 1] ?? state.extra + 1} more.`;
  const who = large(pair(state, side));
  const won = state.won === side ? 'and that is the match' : `and that is worth ${many(games, 'game')}`;
  if (taken[side] === CARDS) return `${who} have all ten tricks, ${won}.`;
  return `${who} have ${points[side]} of the 120 points, ${won}.`;
}

/** How the match stands. */
export const score = (state: State): string => {
  const mine = state.me < 0 ? 0 : sideOf(state.me);
  const [a, b] = [state.score[mine], state.score[mine ? 0 : 1]];
  if (!a && !b) return `Nobody has won a game yet. ${large(NUMBERS[MATCH]!)} win the match.`;
  return `${large(pair(state, mine))}: ${many(a, 'game')}. ${large(pair(state, mine ? 0 : 1))}: ${many(b, 'game')}. ${large(NUMBERS[MATCH]!)} win the match.`;
};

/** What somebody has to do with the card that was led, once it is their turn. */
export function follows(hand: readonly number[], led: number | undefined): string {
  if (led === undefined) return 'You lead, with any card you like.';
  const name = SUITS[suit(led)]!;
  return hand.some((c) => suit(c) === suit(led)) ? `You have to follow suit: ${name}.` : `You have no ${name}, so you can play anything.`;
}

export interface Seen {
  round: Round;
  now: Standing;
  /** What somebody has in their hand, and whether it is up to them. */
  hand: readonly number[];
  mine: boolean;
  /** Four cards are on the table, and nobody has taken them yet. */
  full: boolean;
  /** The round is over, and everybody has seen how. */
  over: boolean;
  /** Everybody has seen everything there is, so now it is up to somebody. */
  done: boolean;
}

/** How things are, in a sentence or two. */
export function standingOf(state: State, { round, now, hand, mine, full, over, done }: Seen): string {
  const { phase, chairs, me } = state;
  const chair = chairs[me];
  const others = chairs.flatMap((c, i) => (c && i !== me ? [c.name] : []));
  if (phase === 'before') {
    if (!chair) return others.length ? `${and(others)} ${others.length === 1 ? 'is' : 'are'} at this table.${others.length < chairs.length ? ' There is room for you.' : ''}` : 'Nobody is at this table any more.';
    if (chair.away) return 'The house plays for you until you are back.';
    return others.length ? 'Whoever wants to can deal.' : 'Nobody else is here yet. The house plays wherever nobody sits, so you can deal whenever you like.';
  }
  if (over) return `${outcome(state, round)} The next ${state.won === null ? 'round' : 'match'} begins in a moment.`;
  const trick = now.tricks.at(-1);
  if (full) return `The trick goes to ${nameOf(state, trick!.winner)}.`;
  const lies = round.plays.length % 4 ? trick!.cards : [];
  if (mine) return `Your turn. ${follows(hand, lies[0])}${lies.length ? ` On the table: the ${and(lies.map(called))}.` : ''}`;
  const waits = done && now.turn >= 0 && now.turn !== me ? ` ${nameOf(state, now.turn, true)} is thinking.` : '';
  if (!round.plays.length) return `${s(state, state.dealer, 'deal')}. Trumps are ${SUITS[suit(round.trump)]}, by the ${called(round.trump)}.${waits}`;
  if (!lies.length) return `The trick goes to ${nameOf(state, trick!.winner)}.${waits}`;
  return `${s(state, (trick!.first + lies.length - 1) % 4, 'play')} the ${called(lies.at(-1)!)}.${waits}`;
}

/** What somebody has done, for the list of what has happened. `me` is the name of whoever reads this. */
export function told({ who, what, much }: Said, me: string): string {
  const mine = who === me && !!me;
  const does = (one: string, i: string) => `${mine ? 'You' : who} ${mine ? i : one}`;
  switch (what) {
    case 'sits': return `${does('sits', 'sit')} down.`;
    case 'moves': return `${does('takes', 'take')} another chair.`;
    case 'leaves': return `${does('gets', 'get')} up and ${mine ? 'leave' : 'leaves'}.`;
    case 'late': return `${does('does', 'do')} not answer in time. The house goes on.`;
    case 'deal': return `Round ${much}.`;
  }
}
