/**
 * Where the sun is over Lisbon at a given moment. Good to about a hundredth of a degree, which is
 * a few millimetres on the library floor. The formulas are the Astronomical Almanac's short ones.
 */
const LISBON = { north: 38.7223, east: -9.1393 };
const RAD = Math.PI / 180;

export interface Sun {
  /** Radians above the horizon, negative at night. */
  height: number;
  /** Radians from north, clockwise. */
  from: number;
}

export function sunOver(date: Date): Sun {
  const d = date.getTime() / 86_400_000 - 10_957.5; // days since noon on 1 January 2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = (23.439 - 0.00000036 * d) * RAD;
  const east = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l));
  const up = Math.asin(Math.sin(tilt) * Math.sin(l));
  const turn = ((18.697374558 + 24.06570982441908 * d) * 15 + LISBON.east) * RAD - east;
  const lat = LISBON.north * RAD;
  return {
    height: Math.asin(Math.sin(lat) * Math.sin(up) + Math.cos(lat) * Math.cos(up) * Math.cos(turn)),
    from: Math.atan2(-Math.sin(turn), Math.tan(up) * Math.cos(lat) - Math.sin(lat) * Math.cos(turn)),
  };
}

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

/** The time on a clock in Lisbon, in hours. */
export function lisbonHours(date: Date): number {
  const [h, m, s] = clock.formatToParts(date)
    .filter((p) => p.type !== 'literal')
    .map((p) => Number(p.value)) as [number, number, number];
  return h + m / 60 + s / 3600;
}
