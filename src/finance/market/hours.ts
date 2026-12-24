/**
 * When stock exchanges are open: their hours, their holidays, and the days they go home early. All of that is worked
 * out from the rules, so it also holds for years nobody has printed a calendar for yet. Only Hong Kong goes by the
 * moon, and there the days come from a list, see `days.json`.
 *
 * What no rule knows is a day of mourning, a typhoon or a power cut.
 */
import { time } from '../../lib/numbers';
import { dated } from '../../lib/written';
import moon from './days.json' with { type: 'json' };

/** A day, written like 2026-12-24. */
export type Day = string;

const DAY = 86_400_000;
const utc = (day: Day): number => Date.parse(day);
const dayOf = (t: number): Day => new Date(t).toISOString().slice(0, 10);
export const later = (day: Day, days: number): Day => dayOf(utc(day) + days * DAY);
/** 0 is Sunday. */
const weekday = (day: Day): number => new Date(utc(day)).getUTCDay();
const weekend = (day: Day): boolean => weekday(day) % 6 === 0;
const on = (year: number, month: number, date: number): Day => dayOf(Date.UTC(year, month - 1, date));

/** The so many-th Monday of a month (or whatever day it is), and -1 for the last one. */
function nth(year: number, month: number, many: number, which = 1): Day {
  if (many < 0) {
    const last = dayOf(Date.UTC(year, month, 0));
    return later(last, -((weekday(last) - which + 7) % 7));
  }
  const first = on(year, month, 1);
  return later(first, ((which - weekday(first) + 7) % 7) + (many - 1) * 7);
}

/** Easter Sunday, the way the church counts it. */
export function easter(year: number): Day {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return on(year, Math.floor(n / 31), (n % 31) + 1);
}

/** What happens on one of the days that are not like all others. Without `until` nobody comes in at all. */
export interface Off {
  name: string;
  /** They go home early: minutes after midnight, on their own clock. */
  until?: number;
}
type Days = Map<Day, Off>;

export interface Exchange {
  id: string;
  city: string;
  /** What it is called, for a sentence. */
  name: string;
  zone: string;
  /** From when until when, in minutes after midnight. With a break for lunch there are two of them. */
  hours: [from: number, to: number][];
  /** The special days of a year. Those on a weekend do not matter. */
  days(year: number): Days;
  /** The last year anybody knows those for. */
  until?: number;
}

const at = (hours: number, minutes = 0): number => hours * 60 + minutes;

/** Whoever has a holiday on a weekend gets the next day that is not one yet. */
function moved(list: [Day, string][], free: (day: Day) => boolean): [Day, string][] {
  const taken = new Set(list.filter(([day]) => !free(day)).map(([day]) => day));
  return list.map(([day, name]) => {
    if (!free(day)) return [day, name];
    let next = later(day, 1);
    while (free(next) || taken.has(next)) next = later(next, 1);
    taken.add(next);
    return [next, name];
  });
}
const closed = (list: [Day, string][]): Days => new Map(list.map(([day, name]) => [day, { name }]));
/** The last day anybody works before this one. */
function eve(day: Day, days: Days): Day {
  let it = later(day, -1);
  while (weekend(it) || (days.has(it) && days.get(it)!.until === undefined)) it = later(it, -1);
  return it;
}
const GOOD_FRIDAY = 'Good Friday';
const EASTER_MONDAY = 'Easter Monday';
const NEW_YEAR = 'New Year’s Day';
const CHRISTMAS = 'Christmas Day';
const BOXING = 'Boxing Day';
const fridayAndMonday = (year: number): [Day, string][] => [[later(easter(year), -2), GOOD_FRIDAY], [later(easter(year), 1), EASTER_MONDAY]];

function newYork(year: number): Days {
  // A Saturday moves to the Friday before, unless that is still last year. A Sunday moves to the Monday after.
  const near = (day: Day): Day => (weekday(day) === 6 ? later(day, -1) : weekday(day) === 0 ? later(day, 1) : day);
  const thanks = nth(year, 11, 4, 4);
  const days = closed([
    ...(weekday(on(year, 1, 1)) === 6 ? [] : [[near(on(year, 1, 1)), NEW_YEAR] as [Day, string]]),
    [nth(year, 1, 3), 'Martin Luther King Day'],
    [nth(year, 2, 3), 'Washington’s Birthday'],
    [later(easter(year), -2), GOOD_FRIDAY],
    [nth(year, 5, -1), 'Memorial Day'],
    [near(on(year, 6, 19)), 'Juneteenth'],
    [near(on(year, 7, 4)), 'Independence Day'],
    [nth(year, 9, 1), 'Labor Day'],
    [thanks, 'Thanksgiving'],
    [near(on(year, 12, 25)), CHRISTMAS],
  ]);
  for (const [day, name] of [[on(year, 7, 3), 'the day before Independence Day'], [later(thanks, 1), 'the day after Thanksgiving'], [on(year, 12, 24), 'Christmas Eve']] as const) if (!weekend(day) && !days.has(day)) days.set(day, { name, until: at(13) });
  return days;
}

/** The last day of work before Christmas, and before the new year. */
function short(days: Days, year: number, until: number): Days {
  for (const [day, name] of [[on(year, 12, 25), 'Christmas'], [on(year + 1, 1, 1), 'New Year']] as const) days.set(eve(day, days), { name: `the last day before ${name}`, until });
  return days;
}

const london = (year: number): Days =>
  short(
    closed([
      ...moved([[on(year, 1, 1), NEW_YEAR], [on(year, 12, 25), CHRISTMAS], [on(year, 12, 26), BOXING]], weekend),
      ...fridayAndMonday(year),
      [nth(year, 5, 1), 'the bank holiday in May'],
      [nth(year, 5, -1), 'the bank holiday in spring'],
      [nth(year, 8, -1), 'the bank holiday in summer'],
    ]),
    year,
    at(12, 30),
  );

/** Holidays that are lost when they fall on a weekend. */
const european = (year: number): [Day, string][] => [[on(year, 1, 1), NEW_YEAR], ...fridayAndMonday(year), [on(year, 5, 1), 'Labour Day'], [on(year, 12, 25), CHRISTMAS], [on(year, 12, 26), BOXING]];

/** Lisbon, Paris, Amsterdam and Brussels are one exchange. It closes at five past two in Paris on short days, which is five past one in Lisbon. */
function lisbon(year: number): Days {
  const days = closed(european(year));
  for (const [day, name] of [[on(year, 12, 24), 'Christmas Eve'], [on(year, 12, 31), 'New Year’s Eve']] as const) if (!weekend(day)) days.set(day, { name, until: at(13, 5) });
  return days;
}

const frankfurt = (year: number): Days => closed([...european(year), [on(year, 12, 24), 'Christmas Eve'], [on(year, 12, 31), 'New Year’s Eve']]);

function tokyo(year: number): Days {
  // When day and night are equally long. That is how the law puts it, and this is good until 2099.
  const equal = (start: number): number => Math.floor(start + 0.242194 * (year - 1980)) - Math.floor((year - 1980) / 4);
  const list: [Day, string][] = [
    [on(year, 1, 1), NEW_YEAR],
    [nth(year, 1, 2), 'Coming of Age Day'],
    [on(year, 2, 11), 'National Foundation Day'],
    [on(year, 2, 23), 'the Emperor’s Birthday'],
    [on(year, 3, equal(20.8431)), 'the first day of spring'],
    [on(year, 4, 29), 'Showa Day'],
    [on(year, 5, 3), 'Constitution Day'],
    [on(year, 5, 4), 'Greenery Day'],
    [on(year, 5, 5), 'Children’s Day'],
    [nth(year, 7, 3), 'Marine Day'],
    [on(year, 8, 11), 'Mountain Day'],
    [nth(year, 9, 3), 'Respect for the Aged Day'],
    [on(year, 9, equal(23.2488)), 'the first day of autumn'],
    [nth(year, 10, 2), 'Sports Day'],
    [on(year, 11, 3), 'Culture Day'],
    [on(year, 11, 23), 'Labour Thanksgiving Day'],
  ];
  // One that falls on a Sunday is made up for on the next day that is not one yet. A Saturday is just lost.
  const days = closed([...list, ...moved(list, (day) => weekday(day) === 0)]);
  // And a day between two of them is one as well.
  for (const day of [...days.keys()]) if (days.has(later(day, 2)) && !days.has(later(day, 1)) && weekday(later(day, 1)) !== 0) days.set(later(day, 1), { name: 'a day between two holidays' });
  for (const day of [on(year, 1, 2), on(year, 1, 3)]) days.set(day, { name: 'the first days of the year' });
  days.set(on(year, 12, 31), { name: 'New Year’s Eve' });
  return days;
}

function hongKong(year: number): Days {
  const days = closed((Object.entries(moon.hongKong.days) as [Day, string][]).filter(([day]) => day.startsWith(`${year}`)));
  const newYear = [...days].find(([, { name }]) => /^Lunar New Year/.test(name))?.[0];
  // They work until noon on the days before the three great holidays, unless that is a weekend.
  for (const [day, name] of [[newYear && later(newYear, -1), 'the eve of the lunar new year'], [on(year, 12, 24), 'Christmas Eve'], [on(year, 12, 31), 'New Year’s Eve']] as const) if (day && days.size && !weekend(day) && !days.has(day)) days.set(day, { name, until: at(12) });
  return days;
}

const sydney = (year: number): Days =>
  short(
    closed([
      ...moved([[on(year, 1, 1), NEW_YEAR], [on(year, 1, 26), 'Australia Day'], [on(year, 12, 25), CHRISTMAS], [on(year, 12, 26), BOXING]], weekend),
      ...fridayAndMonday(year),
      [on(year, 4, 25), 'Anzac Day'],
      [nth(year, 6, 2), 'the King’s Birthday'],
    ]),
    year,
    at(14, 10),
  );

/** All the way around the world, from west to east. */
export const EXCHANGES = [
  { id: 'new-york', city: 'New York', name: 'the New York Stock Exchange', zone: 'America/New_York', hours: [[at(9, 30), at(16)]], days: newYork },
  { id: 'london', city: 'London', name: 'the London Stock Exchange', zone: 'Europe/London', hours: [[at(8), at(16, 30)]], days: london },
  { id: 'lisbon', city: 'Lisbon', name: 'Euronext', zone: 'Europe/Lisbon', hours: [[at(8), at(16, 30)]], days: lisbon },
  { id: 'frankfurt', city: 'Frankfurt', name: 'Xetra', zone: 'Europe/Berlin', hours: [[at(9), at(17, 30)]], days: frankfurt },
  { id: 'hong-kong', city: 'Hong Kong', name: 'the Hong Kong Stock Exchange', zone: 'Asia/Hong_Kong', hours: [[at(9, 30), at(12)], [at(13), at(16)]], days: hongKong, until: moon.hongKong.until },
  { id: 'tokyo', city: 'Tokyo', name: 'the Tokyo Stock Exchange', zone: 'Asia/Tokyo', hours: [[at(9), at(11, 30)], [at(12, 30), at(15, 30)]], days: tokyo },
  { id: 'sydney', city: 'Sydney', name: 'the Australian Securities Exchange', zone: 'Australia/Sydney', hours: [[at(10), at(16)]], days: sydney },
] as const satisfies Exchange[];
export type City = (typeof EXCHANGES)[number]['id'];

const books = new Map<string, Days>();
/** The special days around a year. They get worked out once. */
function off(it: Exchange, day: Day): Off | undefined {
  const key = `${it.id} ${day.slice(0, 4)}`;
  let days = books.get(key);
  if (!days) books.set(key, (days = it.days(Number(day.slice(0, 4)))));
  return days.get(day);
}

/** When they work on this day, on their own clock. Nothing on a weekend or a holiday. */
export function sessions(it: Exchange, day: Day): [from: number, to: number][] {
  if (weekend(day)) return [];
  const special = off(it, day);
  if (!special) return it.hours;
  if (special.until === undefined) return [];
  return it.hours.filter(([from]) => from < special.until!).map(([from, to]) => [from, Math.min(to, special.until!)]);
}
export const special = (it: Exchange, day: Day): Off | undefined => (weekend(day) ? undefined : off(it, day));

const clocks = new Map<string, Intl.DateTimeFormat>();
/** The day somewhere else, and how many minutes of it are over. */
export function there(zone: string, now: number): { day: Day; minutes: number } {
  let clock = clocks.get(zone);
  if (!clock) clocks.set(zone, (clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })));
  const part = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value])) as Record<string, string>;
  return { day: `${part.year}-${part.month}-${part.day}`, minutes: Number(part.hour) * 60 + Number(part.minute) + Number(part.second) / 60 };
}

/** The moment when a clock somewhere else shows this. */
export function moment(zone: string, day: Day, minutes: number): number {
  const wanted = utc(day) + minutes * 60_000;
  let t = wanted;
  // The first guess is off by as much as their clocks are. The second one is only wrong when the hour changes in between.
  for (let i = 0; i < 2; i++) {
    const it = there(zone, t);
    t += wanted - (utc(it.day) + it.minutes * 60_000);
  }
  return Math.round(t / 1000) * 1000;
}

export interface State {
  open: boolean;
  /** When that changes. */
  until: number;
  /** Nothing happens right now, but it goes on today. */
  lunch: boolean;
  /** Why nobody is there today, or why they go home early. */
  special?: Off;
  /** Nobody knows the holidays of that year, so it might be closed all the same. */
  unsure: boolean;
}

/** When they work within a stretch of time. The first and the last of it may have begun before, or go on after. */
export function work(it: Exchange, from: number, to: number): [from: number, to: number][] {
  const out: [number, number][] = [];
  const last = there(it.zone, to).day;
  for (let { day } = there(it.zone, from); day <= last; day = later(day, 1))
    for (const [a, b] of sessions(it, day)) {
      const [begins, ends] = [moment(it.zone, day, a), moment(it.zone, day, b)];
      if (ends > from && begins < to) out.push([Math.max(begins, from), Math.min(ends, to)]);
    }
  return out;
}

/** Whether an exchange is open right now, and for how long that stays like this. */
export function state(it: Exchange, now: number): State {
  const { day, minutes } = there(it.zone, now);
  const today = sessions(it, day);
  const unsure = !!it.until && Number(day.slice(0, 4)) > it.until;
  const about = { special: special(it, day), unsure };
  const current = today.find(([from, to]) => minutes >= from && minutes < to);
  if (current) return { open: true, until: moment(it.zone, day, current[1]), lunch: false, ...about };
  const next = today.find(([from]) => from > minutes);
  if (next) return { open: false, until: moment(it.zone, day, next[0]), lunch: next !== today[0], ...about };
  let then = day;
  let hours: [number, number][] = [];
  // Golden Week and New Year are long, but not that long.
  for (let i = 0; i < 20 && !hours.length; i++) hours = sessions(it, (then = later(then, 1)));
  return { open: false, until: moment(it.zone, then, hours[0]?.[0] ?? 0), lunch: false, ...about };
}

/** A moment, the way people talk about it: only the time if it is today, then tomorrow, then what day of the week. */
export function when(t: number, now: number): string {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const days = Math.round((new Date(t).setHours(0, 0, 0, 0) - midnight) / DAY);
  if (days === 0) return time(t);
  return `${days === 1 ? 'tomorrow' : dated(t, days < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short' })}, ${time(t)}`;
}

/** What there is to say about an exchange: what it is right now, and what comes next. */
export function said({ open, until, lunch, special, unsure }: State, now: number): [is: string, then: string] {
  const then = `until ${when(until, now)}`;
  if (lunch) return ['At lunch', then];
  if (open) return ['Open', special ? `only ${then}, because of ${special.name}` : then];
  // Nobody has written down the holidays of that year yet.
  if (unsure) return ['Closed', `${then}, unless that is a holiday`];
  return [special && special.until === undefined ? `Closed for ${special.name}` : 'Closed', then];
}
