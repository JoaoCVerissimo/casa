/** What has been done so far. It is kept in the browser. Only the trunk may take it along, and only for whoever has the key. */
import { whenever, wrote } from '../../casa/keep.ts';
import type { Muscle } from '../coach/body.ts';
import { exercise, isId, ZONES, type Id, type Zone } from './exercises.ts';

export interface Entry {
  /** When it was over, as the clock says it: 2026-12-23T19:30:00.000Z. */
  at: string;
  zone: Zone;
  /** How long it took, and how long it should have taken. */
  minutes: number;
  planned: number;
  /** How often each exercise was done. */
  sets: Partial<Record<Id, number>>;
}

const DAY = 86_400_000;
const KEY = 'gym:diary';

/** Takes whatever was written down, and keeps what makes sense. */
export function read(text: string | null): Entry[] {
  let all: unknown;
  try {
    all = JSON.parse(text ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(all)) return [];
  return all
    .filter((e): e is Entry => !!e && typeof e === 'object' && !Number.isNaN(Date.parse((e as Entry).at)) && (e as Entry).zone in ZONES && (e as Entry).minutes > 0 && !!(e as Entry).sets)
    .map((e) => ({ at: new Date(e.at).toISOString(), zone: e.zone, minutes: Math.round(e.minutes), planned: Math.round(e.planned) || Math.round(e.minutes), sets: Object.fromEntries(Object.entries(e.sets).filter(([id, n]) => isId(id) && n! > 0)) }))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** Two diaries in one, for whoever trains on a phone and on a computer. */
export function merge(a: readonly Entry[], b: readonly Entry[]): Entry[] {
  return [...new Map([...a, ...b].map((e) => [e.at, e])).values()].sort((x, y) => x.at.localeCompare(y.at));
}

/** Weeks begin on a Monday, at midnight. */
export function monday(now: Date): Date {
  const it = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  it.setDate(it.getDate() - ((it.getDay() + 6) % 7));
  return it;
}
export const thisWeek = (all: readonly Entry[], now = new Date()): Entry[] => all.filter((e) => Date.parse(e.at) >= +monday(now) && Date.parse(e.at) <= +now);

/** How many whole days ago something was, by the calendar. */
export function daysAgo(at: string, now = new Date()): number {
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((day(now) - day(new Date(at))) / DAY);
}

export const lastOf = (all: readonly Entry[], zone: Zone): Entry | undefined => all.findLast((e) => e.zone === zone);

/** What is due: what has never been done, or else what has been waiting the longest. */
export function due(all: readonly Entry[]): Zone {
  const zones = Object.keys(ZONES) as Zone[];
  return zones.map((zone) => ({ zone, at: lastOf(all, zone)?.at ?? '' })).sort((a, b) => a.at.localeCompare(b.at))[0]!.zone;
}

/** Sets for each muscle in the last seven days. What only helps counts for half. */
export function load(all: readonly Entry[], now = new Date()): Partial<Record<Muscle, number>> {
  const sum: Partial<Record<Muscle, number>> = {};
  for (const { at, sets } of all) {
    if (+now - Date.parse(at) > 7 * DAY || Date.parse(at) > +now) continue;
    for (const [id, n] of Object.entries(sets) as [Id, number][]) {
      const { works, helps = [] } = exercise(id);
      for (const m of works) sum[m] = (sum[m] ?? 0) + n;
      for (const m of helps) sum[m] = (sum[m] ?? 0) + n / 2;
    }
  }
  return sum;
}
/** With so many hard sets a week every muscle has had enough to get somewhere. See Iversen and others, 2021. */
export const ENOUGH = 4;

/* Where it is kept ---------------------------------------------------------------------------- */

let kept: Entry[] | null = null;
const listeners = new Set<() => void>();
/** Tells somebody whenever something was written down. */
export const listen = (heard: () => void): void => void listeners.add(heard);

export function entries(): readonly Entry[] {
  if (kept) return kept;
  try {
    kept = read(localStorage.getItem(KEY));
  } catch {
    // Some private windows have no memory at all.
    kept = [];
  }
  return kept;
}

export function write(all: readonly Entry[]): void {
  kept = [...all];
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // See above. Then it lasts until the window is closed.
  }
  wrote(KEY);
  for (const heard of listeners) heard();
}
whenever(KEY, () => {
  kept = null;
  for (const heard of listeners) heard();
});
