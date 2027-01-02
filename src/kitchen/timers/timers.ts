/** Timers by the clock on the wall: they know when they end, and not how often something has ticked. So they are right again after a computer has slept. */

export interface Timer {
  /** What it is for: `Simmer`. */
  name: string;
  /** Which recipe it belongs to, or nothing. */
  of: string;
  /** All of these are in milliseconds. */
  long: number;
  /** When it ends. Null if somebody has stopped it. */
  ends: number | null;
  /** How much was left when it was stopped. */
  left: number;
  /** In which order they have been made. */
  at: number;
  /** It has rung, and somebody has heard it. */
  heard?: boolean;
}
export type Timers = Record<string, Timer>;

export const MOST = 24 * 3600_000;
export const made = (name: string, long: number, now: number, of = ''): Timer => ({ name: name.trim().slice(0, 60) || 'Timer', of, long: Math.min(MOST, Math.max(1000, long)), ends: now + Math.min(MOST, Math.max(1000, long)), left: 0, at: now });
export const leftOf = (t: Timer, now: number): number => (t.ends === null ? t.left : Math.max(0, t.ends - now));
export const over = (t: Timer, now: number): boolean => t.ends !== null && t.ends <= now;
export const running = (t: Timer, now: number): boolean => t.ends !== null && t.ends > now;
/** How long ago it has rung. */
export const late = (t: Timer, now: number): number => (over(t, now) ? now - t.ends! : 0);

export const held = (t: Timer, now: number): Timer => (running(t, now) ? { ...t, ends: null, left: leftOf(t, now) } : t);
export const goes = (t: Timer, now: number): Timer => (t.ends === null ? { ...t, ends: now + t.left } : t);
/** A little more, also when it has rung already: `five more minutes`. */
export const more = (t: Timer, by: number, now: number): Timer =>
  t.ends === null ? { ...t, left: Math.min(MOST, t.left + by), long: Math.max(t.long, t.left + by) } : { ...t, ends: Math.min(now + MOST, Math.max(t.ends, now) + by), long: Math.max(t.long, leftOf(t, now) + by), heard: false };

/** Those that want to be heard. */
export const ringing = (all: Timers, now: number): string[] => Object.keys(all).filter((id) => over(all[id]!, now) && !all[id]!.heard);
/** Whether to make a noise about it. Somebody may be in the cellar, but nobody is there for hours. Each of them counts for itself, so the second pot rings even if nobody came for the first. */
export const loudly = (all: Timers, now: number, patience = 180_000): boolean => ringing(all, now).some((id) => late(all[id]!, now) < patience);
/** When the next one is due, or null if none is. */
export const next = (all: Timers, now: number): number | null => {
  const ends = Object.values(all).filter((t) => running(t, now)).map((t) => t.ends!);
  return ends.length ? Math.min(...ends) : null;
};
/** Those that are over belong on top, then whoever is next. */
export const sorted = (all: Timers, now: number): [id: string, timer: Timer][] =>
  Object.entries(all).sort(([, a], [, b]) => Number(over(b, now)) - Number(over(a, now)) || Number(a.ends === null) - Number(b.ends === null) || leftOf(a, now) - leftOf(b, now) || a.at - b.at);
/** What has rung long ago is of no use to anybody. */
export const swept = (all: Timers, now: number): Timers => Object.fromEntries(Object.entries(all).filter(([, t]) => late(t, now) < 12 * 3600_000));

/** `4:05`, `1:04:05`. The last second counts as one until it is over. */
export function face(ms: number): string {
  const s = Math.ceil(ms / 1000 - 1e-6);
  const two = (n: number) => String(n).padStart(2, '0');
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
/** The same for somebody who listens: `4 minutes 5 seconds`. */
export function spoken(ms: number): string {
  const s = Math.ceil(ms / 1000 - 1e-6);
  const say = (n: number, one: string) => n > 0 && `${n} ${one}${n === 1 ? '' : 's'}`;
  return [say(Math.floor(s / 3600), 'hour'), say(Math.floor(s / 60) % 60, 'minute'), say(s % 60, 'second')].filter(Boolean).join(' ') || 'no time';
}
/** What somebody types into it: `12`, `12:30`, `1:02:30`, `1 h 30`, `half an hour`. Just a number is minutes. Null if it is none of these. */
export function typed(text: string, waits: (text: string) => { from: number }[]): number | null {
  const t = text.trim().replace(',', '.');
  if (/^\d+(?:\.\d+)?$/.test(t)) return Number(t) > 0 ? Number(t) * 60_000 : null;
  const parts = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/.exec(t);
  if (parts) return ((Number(parts[1] ?? 0) * 60 + Number(parts[2])) * 60 + Number(parts[3])) * 1000 || null;
  const s = waits(text).reduce((sum, w) => sum + w.from, 0);
  return s ? s * 1000 : null;
}
