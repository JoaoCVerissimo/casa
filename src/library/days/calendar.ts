import { dater } from '../../lib/written';

/**
 * The days on which the library looks a little different, and what is there then. This is the only place that knows
 * them. `days.ts` sends for what belongs to a day, and only on that day, so all the others cost nothing.
 */

/** A day of the year, or so many days after Easter Sunday. */
type When = readonly [month: number, day: number] | { easter: number };
/** Where something can stand or hang. No two days that fall together may want the same place. */
export type Place = 'floor' | 'rails' | 'clock' | 'left' | 'middle' | 'right';

export interface Day {
  id: string;
  /** The first day, and the last. */
  from: When;
  to: When;
  takes: readonly Place[];
  /** For whoever has the page read to them, and does not see it. */
  says: string;
}

export const DAYS = [
  // In Portugal the tree goes up on 8 December, and it stays until the Three Kings have been there.
  { id: 'christmas', from: [12, 8], to: [1, 6], takes: ['floor', 'rails', 'clock', 'left', 'middle'], says: 'It is Christmas in the library: there is a tree with presents under it, and a king cake on the table.' },
  // One raisin for each stroke of midnight, and a wish with every one of them.
  { id: 'new-year', from: [12, 31], to: [1, 1], takes: ['right'], says: 'Two glasses and twelve raisins are ready on the table, for midnight.' },
  { id: 'easter', from: { easter: -2 }, to: { easter: 1 }, takes: ['middle', 'floor'], says: 'It is Easter: there is a basket of painted eggs on the table, and somebody has hidden a few more.' },
  // In 1974 there were carnations in the rifles, and then there was democracy.
  { id: 'carnations', from: [4, 25], to: [4, 25], takes: ['left', 'rails'], says: 'It is 25 April, and there are red carnations everywhere.' },
  { id: 'cake', from: [5, 20], to: [5, 20], takes: ['middle', 'rails', 'floor'], says: 'It is somebody’s birthday: there is a cake on the table.' },
  // Saint Anthony. Lisbon dances the night before, and everybody gets a pot of basil with a verse in it.
  { id: 'saints', from: [6, 12], to: [6, 13], takes: ['left', 'rails'], says: 'Lisbon celebrates Saint Anthony: there are streamers and paper lanterns in the library, and a pot of basil on the table.' },
  { id: 'pumpkins', from: [10, 28], to: [10, 31], takes: ['floor', 'middle', 'rails'], says: 'It is Halloween: pumpkins glow in the library, and there are bats under the gallery.' },
  // Saint Martin's day. There is always sun, there is new wine, and nobody goes without chestnuts.
  { id: 'chestnuts', from: [11, 10], to: [11, 11], takes: ['middle', 'right'], says: 'It is Saint Martin’s day: there are roasted chestnuts on the table.' },
] as const satisfies readonly Day[];
export type DayId = (typeof DAYS)[number]['id'];

/** Days since 1970, so that they can be counted. */
const count = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / 86_400_000;

/** The month and the day of Easter Sunday: the first one after the first full moon of spring, as the church counts it. */
export function easter(year: number): [month: number, day: number] {
  const golden = year % 19;
  const [century, rest] = [Math.floor(year / 100), year % 100];
  const leaps = century - Math.floor(century / 4) - Math.floor((century - Math.floor((century + 8) / 25) + 1) / 3);
  const moon = (19 * golden + leaps + 15) % 30;
  const week = (32 + 2 * (century % 4) + 2 * Math.floor(rest / 4) - moon - (rest % 4)) % 7;
  const late = Math.floor((golden + 11 * moon + 22 * week) / 451);
  const at = moon + week - 7 * late + 114;
  return [Math.floor(at / 31), (at % 31) + 1];
}

const placed = (when: When, year: number): number => ('easter' in when ? count(year, ...easter(year)) + when.easter : count(year, ...when));

/** What there is to celebrate in Lisbon at a moment. */
export function on(at: number): (typeof DAYS)[number][] {
  const parts = dater({ timeZone: 'Europe/Lisbon', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(at);
  const [year, month, day] = (['year', 'month', 'day'] as const).map((type) => Number(parts.find((p) => p.type === type)!.value)) as [number, number, number];
  const today = count(year, month, day);
  // Christmas begins in one year and ends in the next.
  return DAYS.filter(({ from, to }) => [year - 1, year].some((y) => {
    const first = placed(from, y);
    const last = placed(to, y);
    return first <= today && today <= (last < first ? placed(to, y + 1) : last);
  }));
}
