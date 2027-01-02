import { dated, dater } from '../../lib/written';

/** Unix time, and what the clocks say. It counts the seconds since the beginning of 1970 in Greenwich, without leap seconds. */

export type Unit = 'seconds' | 'milliseconds';
/** The years 1 to 9999. Before that, and after it, nobody agrees on how to write a year. */
export const FIRST = Date.parse('0001-01-01T00:00:00Z');
export const LAST = Date.parse('9999-12-31T23:59:59.999Z');

/** Reads a stamp. Without a `unit`, it goes by its length: seconds take twelve digits only in the year 5138. Null when it is no number. */
export function stamp(text: string, unit: Unit | null): { at: number; unit: Unit } | null {
  const it = text.trim().replace(/[\s,_']/g, '').replace(/^[−–]/, '-');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(it)) return null;
  const n = Number(it);
  const is = unit ?? (Math.abs(n) >= 1e11 ? 'milliseconds' : 'seconds');
  return { at: Math.round(is === 'seconds' ? n * 1000 : n), unit: is };
}
export const within = (at: number): boolean => at >= FIRST && at <= LAST;
/** 1700000000, or 1700000000.123 if it is not a whole one. */
export const seconds = (at: number): string => (at % 1000 ? (at / 1000).toFixed(3) : String(at / 1000));

const PARTS: Intl.DateTimeFormatOptions = { hourCycle: 'h23', era: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' };
/** What a clock there shows, as if it stood in Greenwich. So two of them can be compared with each other. */
function shows(zone: string, at: number): number {
  const part = Object.fromEntries(dater({ ...PARTS, timeZone: zone }).formatToParts(at).map(({ type, value }) => [type, value])) as Record<string, string>;
  const year = part.era === 'BC' ? 1 - Number(part.year) : Number(part.year);
  // The year 99 would turn into 1999 in any other way.
  const day = new Date(0);
  day.setUTCFullYear(year, Number(part.month) - 1, Number(part.day));
  return day.getTime() + (Number(part.hour) * 3600 + Number(part.minute) * 60 + Number(part.second)) * 1000 + (((at % 1000) + 1000) % 1000);
}
/** How far the clocks there are ahead of Greenwich, in milliseconds. */
export const ahead = (zone: string, at: number): number => shows(zone, at) - at;

/** 2026-10-25 and 01:30:00, for a field where somebody can change it. */
export function wall(zone: string, at: number): { day: string; time: string } {
  const it = new Date(shows(zone, at)).toISOString();
  return { day: it.slice(0, 10), time: it.slice(11, 19) };
}

/**
 * Every moment when a clock there shows this. Nearly always that is one. When the clocks go back, an hour comes twice,
 * and there are two. When they go forward, an hour is missing: then there is none, and `instead` is what a clock shows
 * that nobody has put forward yet, which is what most programs take.
 */
export function moments(zone: string, day: string, time: string): { at: number[]; instead: number } | null {
  const clock = Date.parse(`${day}T${time.length === 5 ? `${time}:00` : time}Z`);
  // Browsers take the 30th of February for the 2nd of March.
  if (Number.isNaN(clock) || new Date(clock).toISOString().slice(0, 10) !== day) return null;
  // One and a half days to both sides: in 2011, Samoa left out a whole one.
  const DAY = 86_400_000;
  const offs = [-1.5, -1, 0, 1, 1.5].map((d) => ahead(zone, clock + d * DAY));
  const at = [...new Set(offs)].map((off) => clock - off).filter((t) => shows(zone, t) === clock).sort((a, b) => a - b);
  return { at, instead: clock - offs[0]! };
}

/** +01:00, or nothing at all in Greenwich. */
export function offset(ms: number): string {
  const s = Math.round(Math.abs(ms) / 1000);
  const two = (v: number) => String(v).padStart(2, '0');
  const [h, m, rest] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
  return `${ms < 0 ? '−' : '+'}${two(h)}:${two(m)}${rest ? `:${two(rest)}` : ''}`;
}
/** 2026-10-25T01:30:00+01:00, which every program understands. */
export function iso(zone: string, at: number): string {
  const off = Math.round(ahead(zone, at) / 60_000) * 60_000;
  const it = new Date(at + off).toISOString().replace(/\.000Z$|Z$/, '');
  return off || zone !== 'UTC' ? `${it}${offset(off).replace('−', '-')}` : `${it}Z`;
}
/** Sunday, 25 October 2026 at 01:30:00, and how far that is from Greenwich. */
export function said(zone: string, at: number): { when: string; off: string } {
  const when = dated(at, { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const off = ahead(zone, at);
  return { when, off: off ? `UTC${offset(off)}` : 'UTC' };
}
