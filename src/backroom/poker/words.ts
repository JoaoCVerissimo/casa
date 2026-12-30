import { plain } from '../../lib/numbers';
import type { Said } from './game';
import { best, handName } from './hands';
import type { State } from './wire';

/** Everything there is to say about a hand of poker, for whoever can't see the table, or has just looked away. */

/** “Ana”, “Ana and Rui”, “Ana, Rui and Eva”. */
export const listed = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)!}`);
const chips = (n: number) => (n === 1 ? 'one chip' : `${plain(n)} chips`);

/** What somebody has done. `me` is the name of whoever reads this. */
export function told({ who, what, much }: Said, me: string): string {
  const mine = who === me && !!me;
  /** “Ana folds”, but “you fold”. */
  const s = (does: string, i = does.replace(/e?s$/, '')) => `${mine ? 'You' : who} ${mine ? i : does}`;
  switch (what) {
    case 'fold': return `${s('folds')}.`;
    case 'check': return `${s('checks', 'check')}.`;
    case 'call': return `${s('calls')} ${plain(much)}.`;
    case 'bet': return `${s('bets')} ${plain(much)}.`;
    case 'raise': return `${s('raises', 'raise')} to ${plain(much)}.`;
    case 'all in': return `${s('is', 'are')} all in with ${plain(much)}.`;
    case 'small': return `${s('puts')} in the small blind, ${plain(much)}.`;
    case 'big': return `${s('puts')} in the big blind, ${plain(much)}.`;
    case 'sits': return `${s('sits')} down.`;
    case 'leaves': return `${s('gets')} up and ${mine ? 'leave' : 'leaves'}.`;
    case 'late': return `${s('does', 'do')} not answer in time.`;
    case 'back': return `${s('gets')} ${plain(much)} back that nobody has matched.`;
    case 'buys': return `${s('gets')} another ${plain(much)}.`;
    case 'deal': return `Hand ${plain(much)}.`;
    case 'flop': return 'The first three cards.';
    case 'turn': return 'The fourth card.';
    case 'river': return 'The last card.';
    case 'wins': return `${s('wins')} ${plain(much)}.`;
  }
}

/** Who has won, and with what. Those who share the same pot with the same hand are in one sentence. */
function outcome({ won, chairs, me }: State): string {
  const lines = [...new Set(won.map((w) => w.worth))].sort((a, b) => b - a).map((worth) => {
    // Whoever reads this comes last, or “you” would be in the middle.
    const all = won.filter((w) => w.worth === worth).sort((a, b) => Number(a.seat === me) - Number(b.seat === me));
    const names = all.map(({ seat }, i) => (seat === me ? (i ? 'you' : 'You') : (chairs[seat]?.name ?? 'Somebody')));
    const alone = all.length === 1;
    const much = alone ? chips(all[0]!.chips) : `${listed(all.map((w) => plain(w.chips)))} chips`;
    return `${listed(names)} ${alone && all[0]!.seat !== me ? 'wins' : 'win'} ${much}${worth < 0 ? '. Everybody else has folded.' : ` with ${handName(worth)}.`}`;
  });
  return lines.join(' ');
}

/** What whoever is looking holds together with the cards on the table, once there is something to hold. */
export function holding({ chairs, me, board }: State): string {
  const cards = chairs[me]?.cards ?? [];
  return cards.length && board.length ? handName(best([...cards, ...board]).worth) : '';
}

/** How things are, in a sentence or two. */
export function standing(state: State): string {
  const { phase, chairs, me, turn, may, news } = state;
  const others = chairs.flatMap((c, i) => (c && i !== me ? [c] : []));
  const mine = chairs[me];
  if (phase === 'over') return outcome(state);
  if (phase === 'before') {
    if (!mine) return others.length ? `${listed(others.map((c) => c.name))} ${others.length === 1 ? 'is' : 'are'} at this table.${others.length < chairs.length ? ' There is room for you.' : ''}` : 'Nobody is at this table any more.';
    if (!mine.chips) return 'You have no chips left. There are more where those came from.';
    if (mine.away) return 'You are sitting this one out.';
    const ready = others.filter((c) => c.chips && !c.away);
    if (ready.length) return `${ready.length === 1 ? 'There are two of you' : `There are ${['three', 'four', 'five', 'six'][ready.length - 2]!} of you`}. Whoever wants to can deal.`;
    return others.length ? 'Nobody else is playing at the moment.' : 'Nobody else is here yet.';
  }
  // The last thing that somebody else has done is what whoever has looked away wants to know.
  const now = mine?.name ?? '';
  const lately = news.findLast((it) => it.who && it.who !== now);
  const before = lately && !['small', 'big', 'sits', 'buys'].includes(lately.what) ? `${told(lately, now)} ` : '';
  if (may) return `${before}Your turn. ${may.owes ? `It takes ${chips(may.owes)} to stay in.` : 'You can check.'}`;
  const waits = `${chairs[turn]?.name ?? 'Somebody'} is thinking.`;
  if (mine && !mine.plays && !mine.folded && !mine.away && mine.chips) return `${waits} You get cards with the next hand.`;
  return `${before}${waits}`;
}
