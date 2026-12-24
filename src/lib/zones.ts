/** What the clocks say in other places, and back again. */

/** A day, written like 2026-12-24. */
export type Day = string;

const clocks = new Map<string, Intl.DateTimeFormat>();
/** The day somewhere else, and how many minutes of it are over. */
export function there(zone: string, now: number): { day: Day; minutes: number } {
  let clock = clocks.get(zone);
  if (!clock) clocks.set(zone, (clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })));
  const part = Object.fromEntries(clock.formatToParts(now).map(({ type, value }) => [type, value])) as Record<string, string>;
  return { day: `${part.year!.padStart(4, '0')}-${part.month}-${part.day}`, minutes: Number(part.hour) * 60 + Number(part.minute) + Number(part.second) / 60 };
}

/** The moment when a clock somewhere else shows this. */
export function moment(zone: string, day: Day, minutes: number): number {
  const wanted = Date.parse(day) + minutes * 60_000;
  let t = wanted;
  // The first guess is off by as much as their clocks are. The second one is only wrong when the hour changes in between.
  for (let i = 0; i < 2; i++) {
    const it = there(zone, t);
    t += wanted - (Date.parse(it.day) + it.minutes * 60_000);
  }
  return Math.round(t / 1000) * 1000;
}
