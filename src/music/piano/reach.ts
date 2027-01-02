/** What a hand can do, and what it cannot. Only the tests need to know, so that nobody has to find out the hard way. */
import type { Event, Hand, Score } from './score.ts';
import { QUARTER } from './score.ts';

/** How many keys two fingers can be apart without it hurting: the thumb first, then those without it. */
const WITH = [0, 8, 10, 11, 13];
const WITHOUT = [0, 4, 6, 9];
const far = (a: number, b: number) => (Math.min(a, b) === 1 ? WITH[Math.abs(a - b)]! : WITHOUT[Math.abs(a - b)]!);

/** Everything that is too much for one hand, in words. */
export function tooMuch(it: Score, hand: Hand): string[] {
  const all: string[] = [];
  const where = (e: Event) => `bar ${e.bar + 1}, ${hand} hand`;
  /** A higher note needs a finger further to the right, which for the left hand is a lower number. */
  const way = hand === 'right' ? 1 : -1;
  let last: Event | undefined;
  for (const e of it[hand]) {
    const keys = e.notes.map((n) => n.key);
    if (keys.length > 5) all.push(`${where(e)}: nobody has ${keys.length} fingers on it`);
    if (keys.length && Math.max(...keys) - Math.min(...keys) > 12) all.push(`${where(e)}: more than an octave at once`);
    e.notes.forEach((n, i) => {
      const before = e.notes[i - 1];
      if (!before?.finger || !n.finger) return;
      if ((n.finger - before.finger) * way <= 0) all.push(`${where(e)}: the fingers of a chord are crossed`);
      else if (n.key - before.key > far(n.finger, before.finger)) all.push(`${where(e)}: fingers ${before.finger} and ${n.finger} do not reach that far`);
    });
    const [a, b] = [last?.notes[0], e.notes[0]];
    if (last && a?.finger && b?.finger && last.notes.length === 1 && e.notes.length === 1 && a.key !== b.key && last.long < QUARTER) {
      // With a longer note, or a rest, there is time to take the hand somewhere else.
      if (a.finger === b.finger) all.push(`${where(e)}: finger ${a.finger} would have to be in two places`);
      else if (Math.abs(a.key - b.key) > far(a.finger, b.finger)) all.push(`${where(e)}: too far from finger ${a.finger} to finger ${b.finger}`);
      else if ((b.key - a.key) * (b.finger - a.finger) * way < 0 && Math.min(a.finger, b.finger) !== 1) all.push(`${where(e)}: only the thumb can go under the others`);
    }
    last = e;
  }
  return all;
}
