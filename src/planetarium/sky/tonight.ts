import { type AstroTime, Body, Constellation, DefineStar, EclipseKind, Equator, Horizon, Illumination, MakeTime, MoonPhase, NextLocalSolarEclipse, NextLunarEclipse, SearchAltitude, SearchHourAngle, SearchLocalSolarEclipse, SearchLunarEclipse, SearchMoonPhase, SearchRiseSet, SearchSunLongitude, SunPosition } from 'astronomy-engine';
import { BODY, type Ground, observer, skyIn, turnedBy, type Wanderer, type Xyz } from './heaven';

/** What happens in the sky over a place, and when. All of it gets worked out on this computer, for any night there ever was. */

const DAY = 86_400_000;
const RAD = Math.PI / 180;
const time = (ms: number): AstroTime => MakeTime(new Date(ms));
const ms = (t: AstroTime | null): number | null => t && t.date.getTime();

/** How high something is over the horizon, in degrees, and where, from the north by the east. The air lifts it a bit. */
export function lookAt(body: Body, at: number, ground: Ground): { up: number; from: number } {
  const [t, eye] = [time(at), observer(ground)];
  const { ra, dec } = Equator(body, t, eye, true, true);
  const { altitude, azimuth } = Horizon(t, eye, ra, dec, 'normal');
  return { up: altitude, from: azimuth };
}

/** A star, for the ones who only know the sun, the moon and the planets. There is only one of them at a time. */
export function starAt([x, y, z]: Xyz): Body {
  DefineStar(Body.Star1, ((((Math.atan2(y, x) / RAD) % 360) + 360) % 360) / 15, Math.asin(Math.min(1, Math.max(-1, z))) / RAD, 1000);
  return Body.Star1;
}

/* A night ------------------------------------------------------------------------------------------ */

export interface Night {
  /** When the sun is furthest below the horizon, and how high it is then, in degrees. */
  middle: number;
  low: number;
  /** When it goes down and comes up again. Not every night has that, far in the north and in the south. */
  set: number | null;
  rise: number | null;
  /** From when until when it is really dark, with nothing left of the day. */
  dark: [from: number, to: number] | null;
}
/** The night that is going on at that moment, or the nearest one. */
export function night(around: number, ground: Ground): Night {
  const eye = observer(ground);
  const midnight = SearchHourAngle(Body.Sun, eye, 12, time(around - DAY / 2));
  const middle = ms(midnight.time)!;
  const low = midnight.hor.altitude;
  const [noon, late] = [time(middle - DAY / 2), midnight.time];
  const from = ms(SearchAltitude(Body.Sun, eye, -1, noon, 0.5, -18));
  const to = ms(SearchAltitude(Body.Sun, eye, 1, late, 0.5, -18));
  return {
    middle, low,
    set: ms(SearchRiseSet(Body.Sun, eye, -1, noon, 0.5)),
    rise: ms(SearchRiseSet(Body.Sun, eye, 1, late, 0.5)),
    // Where the sun stays away for months, it is dark at noon as well.
    dark: low < -18 ? [from ?? middle - DAY / 2, to ?? middle + DAY / 2] : null,
  };
}

/* When something is up ----------------------------------------------------------------------------- */

export interface Course {
  /** Whether it is up at that moment. */
  up: boolean;
  /** When it comes up and goes down again: this time if it is up, and the next time if it is not. Null if it does not do that within a day. */
  rise: number | null;
  set: number | null;
  /** When it is highest in that time, and how high and where that is, in degrees. */
  top: number;
  high: number;
  from: number;
}
export function course(body: Body, at: number, ground: Ground): Course {
  const eye = observer(ground);
  const now = time(at);
  const up = lookAt(body, at, ground).up > 0;
  const rise = SearchRiseSet(body, eye, 1, now, up ? -1.1 : 1.1);
  const set = SearchRiseSet(body, eye, -1, up ? now : (rise ?? now), 1.1);
  // If it never touches the horizon, the next time that it is highest will do.
  const top = SearchHourAngle(body, eye, 0, rise ?? now).time.date.getTime();
  const { up: high, from } = lookAt(body, top, ground);
  return { up, rise: ms(rise), set: ms(set), top, high, from };
}

/** One of those that can be seen in a night without a telescope. */
export interface Sighting {
  id: Wanderer;
  mag: number;
  /** From when until when, and whether that is as soon as it gets dark, and for as long as it stays dark. */
  from: number;
  to: number;
  dusk: boolean;
  dawn: boolean;
  /** When it is highest, and how high and where that is, in degrees. */
  best: number;
  high: number;
  way: number;
}
const STEP = 5 * 60_000;
/** How far the sun has to be below the horizon for something as bright as that, and how high it has to be itself. */
const shows = (mag: number): [sun: number, up: number] => (mag < -1.5 ? [-4, 4] : mag < 1.5 ? [-7, 6] : [-17, 18]);

/** Which planets there are to see in a night, the brightest one first. */
export function sightings({ middle }: Night, ground: Ground): Sighting[] {
  const eye = observer(ground);
  const mid = time(middle);
  const wayOf = (id: Wanderer): Xyz => {
    const { vec, dist } = Equator(BODY[id], mid, eye, false, true);
    return [vec.x / dist, vec.y / dist, vec.z / dist];
  };
  // In one night they stay where they are, as far as anybody can see. Only the sky turns.
  const sun = wayOf('sun');
  const turns: { at: number; turn: number[]; sun: number }[] = [];
  for (let at = middle - DAY / 2; at <= middle + DAY / 2; at += STEP) {
    const turn = skyIn(at, ground);
    turns.push({ at, turn, sun: Math.asin(turnedBy(turn, sun)[1]) / RAD });
  }
  const all: Sighting[] = [];
  for (const id of ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus'] as const) {
    const way = wayOf(id);
    const { mag } = Illumination(BODY[id], mid);
    const [dark, least] = shows(mag);
    const nights = turns.filter((t) => t.sun < dark);
    const seen = nights.map((t) => ({ at: t.at, way: turnedBy(t.turn, way) })).map(({ at, way: [x, y, z] }) => ({ at, up: Math.asin(y) / RAD, from: ((Math.atan2(x, -z) / RAD) + 360) % 360 })).filter((p) => p.up > least);
    if (seen.length < 4) continue;
    const best = seen.reduce((a, b) => (b.up > a.up ? b : a));
    const [first, last] = [seen[0]!, seen.at(-1)!];
    all.push({ id, mag, from: first.at, to: last.at, dusk: first.at === nights[0]!.at, dawn: last.at === nights.at(-1)!.at, best: best.at, high: best.up, way: best.from });
  }
  return all.sort((a, b) => a.mag - b.mag);
}

/* The moon ----------------------------------------------------------------------------------------- */

export interface Phase {
  name: string;
  /** How much of it is lit, from 0 to 1. */
  lit: number;
  /** When it is full and new the next time. */
  full: number;
  empty: number;
}
export function phase(at: number): Phase {
  const t = time(at);
  const a = MoonPhase(t);
  const lit = Illumination(Body.Moon, t).phase_fraction;
  const grows = a < 180 ? 'and growing' : 'and shrinking';
  const near = (to: number) => Math.abs(((a - to + 540) % 360) - 180);
  const name = near(0) < 7 ? 'New moon' : near(180) < 7 ? 'Full moon' : Math.min(near(90), near(270)) < 5 ? `Half a moon, ${grows}` : lit < 0.5 ? `A thin moon, ${grows}` : `More than half a moon, ${grows}`;
  return { name, lit, full: ms(SearchMoonPhase(180, t, 40))!, empty: ms(SearchMoonPhase(0, t, 40))! };
}

/* Showers and eclipses ----------------------------------------------------------------------------- */

/**
 * The best ones of every year: how far the sun has come when there are most of them, where in the sky they seem to
 * come from, and how many there are in an hour, if it is really dark and that place is right above. From table 5 of
 * the International Meteor Organization's calendar for 2027: https://www.imo.net/files/meteor-shower/cal2027.pdf
 */
const SHOWERS = [
  ['Quadrantids', 283.15, 230, 49, 80],
  ['Lyrids', 32.32, 271, 34, 18],
  ['Eta Aquariids', 45.5, 338, -1, 50],
  ['Delta Aquariids', 128, 340, -16, 25],
  ['Perseids', 140, 48, 58, 110],
  ['Orionids', 208, 95, 16, 20],
  ['Leonids', 235.27, 152, 22, 15],
  ['Geminids', 262.2, 112, 33, 150],
  ['Ursids', 270.7, 217, 76, 10],
] as const;

export interface Shower {
  name: string;
  /** When there are most of them. */
  at: number;
  /** How many of them there are to see in an hour from that place, at best, and when that is. */
  many: number;
  best: number;
  /** How much of the moon is lit in that night, from 0 to 1, if it is up at the best time. */
  moon: number;
}
/** When the sun has come that far again, in degrees from where it is in spring. */
function sunAt(lon: number, from: number): number {
  const days = ((((lon - SunPosition(time(from)).elon) % 360) + 360) % 360) / 0.98565;
  // It is not always equally fast, so this is only about when. The search gets lost when it has to look through a whole year.
  return ms(SearchSunLongitude(lon, time(from + (days - 5) * DAY), 10))!;
}
/** The next one of them that is worth it from there. */
export function shower(after: number, ground: Ground): Shower | null {
  const year = new Date(after).getUTCFullYear();
  // The place where the sun is in spring moves a bit every year, and their list goes by where it was in 2000.
  const off = ((year - 2000) * 50.29) / 3600;
  // Whoever asks in the night itself does not want to hear about the next one.
  const all = SHOWERS.map(([name, sun, ra, dec, rate]) => ({ name, ra, dec, rate, at: sunAt((sun + off) % 360, after - DAY / 2) })).sort((a, b) => a.at - b.at);
  const eye = observer(ground);
  for (const { name, ra, dec, rate, at } of all) {
    const { dark, middle } = night(at, ground);
    const [from, to] = dark ?? [middle - 1, middle + 1];
    let [high, best] = [-1, from];
    for (let t = from; t <= to; t += STEP * 2) {
      const up = Horizon(time(t), eye, ra / 15, dec).altitude;
      if (up > high) [high, best] = [up, t];
    }
    const many = Math.round(rate * Math.sin(Math.max(0, high) * RAD));
    if (many < 5) continue;
    return { name, at, many, best, moon: lookAt(Body.Moon, best, ground).up > 0 ? Illumination(Body.Moon, time(best)).phase_fraction : 0 };
  }
  return null;
}

export interface Eclipse {
  kind: 'total' | 'annular' | 'partial';
  /** When there is most of it to see from there. That can be when it comes up, or right before it goes down. */
  at: number;
  /** How much of the sun gets dark then, from 0 to 1. For the moon it is not worked out. */
  much?: number;
  /** From when until when there is something to see. */
  from: number;
  to: number;
}
const KINDS: Partial<Record<EclipseKind, Eclipse['kind']>> = { [EclipseKind.Total]: 'total', [EclipseKind.Annular]: 'annular', [EclipseKind.Partial]: 'partial' };

/** Which part of a stretch of time something is up. Nothing if it is not. */
function whileUp(body: Body, from: number, to: number, ground: Ground): [from: number, to: number] | null {
  const eye = observer(ground);
  const [a, b] = [from, to].map((at) => lookAt(body, at, ground).up > 0);
  const long = (to - from) / DAY;
  const [rise, set] = [ms(SearchRiseSet(body, eye, 1, time(from), long)), ms(SearchRiseSet(body, eye, -1, time(from), long))];
  if (a) return [from, set ?? to];
  if (rise !== null) return [rise, b ? to : (set ?? to)];
  return b ? [from, to] : null;
}
const nearest = (at: number, [from, to]: [number, number]) => Math.min(to, Math.max(from, at));

/** How much of the sun is behind the moon, from 0 to 1. */
export function covered(at: number, ground: Ground): number {
  const [t, eye] = [time(at), observer(ground)];
  const [sun, moon] = [Body.Sun, Body.Moon].map((b) => Equator(b, t, eye, true, true)) as [ReturnType<typeof Equator>, ReturnType<typeof Equator>];
  const AU = 149_597_870.7;
  const [R, r] = [Math.asin(695_700 / (sun.dist * AU)), Math.asin(1737.4 / (moon.dist * AU))];
  const dot = (sun.vec.x * moon.vec.x + sun.vec.y * moon.vec.y + sun.vec.z * moon.vec.z) / (sun.dist * moon.dist);
  const d = Math.acos(Math.min(1, dot));
  if (d >= R + r) return 0;
  if (d <= Math.abs(R - r)) return Math.min(1, (r / R) ** 2);
  const [a, b] = [Math.acos((d * d + R * R - r * r) / (2 * d * R)), Math.acos((d * d + r * r - R * R) / (2 * d * r))];
  return (R * R * (a - Math.sin(2 * a) / 2) + r * r * (b - Math.sin(2 * b) / 2)) / (Math.PI * R * R);
}

/** The next time that the moon covers some of the sun, seen from there. */
export function sunCovered(after: number, ground: Ground): Eclipse | null {
  const eye = observer(ground);
  let it = SearchLocalSolarEclipse(time(after), eye);
  for (let i = 0; i < 40; i++) {
    const [from, peak, to] = [it.partial_begin, it.peak, it.partial_end].map((e) => ms(e.time)!) as [number, number, number];
    const up = whileUp(Body.Sun, from, to, ground);
    const at = up && nearest(peak, up);
    const much = at === null ? 0 : covered(at, ground);
    if (up && much > 0.01) return { kind: at === peak ? KINDS[it.kind]! : 'partial', at: at!, much, from: up[0], to: up[1] };
    it = NextLocalSolarEclipse(it.peak.time, eye);
  }
  return null;
}
/** The next time that the moon goes through the shadow of the earth while it is up over that place. */
export function moonDark(after: number, ground: Ground): Eclipse | null {
  let it = SearchLunarEclipse(time(after));
  for (let i = 0; i < 40; i++) {
    const peak = ms(it.peak)!;
    // The outer part of the shadow is so thin that nobody notices.
    const up = it.kind === EclipseKind.Penumbral ? null : whileUp(Body.Moon, peak - it.sd_partial * 60_000, peak + it.sd_partial * 60_000, ground);
    if (up && up[1] - up[0] > 600_000) {
      const at = nearest(peak, up);
      return { kind: Math.abs(at - peak) < it.sd_total * 60_000 ? 'total' : 'partial', at, from: up[0], to: up[1] };
    }
    it = NextLunarEclipse(it.peak);
  }
  return null;
}

/* Signs and what is really there ------------------------------------------------------------------- */

export const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] as const;
/** The figure that something stands in front of. */
export function figureAt([x, y, z]: Xyz): string {
  return Constellation(((((Math.atan2(y, x) / RAD) % 360) + 360) % 360) / 15, Math.asin(Math.min(1, Math.max(-1, z))) / RAD).name;
}
/** The sign of the sun in a horoscope, and the figure that it really stands in front of. */
export function sunIn(at: number): { sign: (typeof SIGNS)[number]; figure: string } {
  const t = time(at);
  const { vec, dist } = Equator(Body.Sun, t, observer({ lat: 0, lon: 0 }), false, true);
  return { sign: SIGNS[Math.floor(SunPosition(t).elon / 30) % 12]!, figure: figureAt([vec.x / dist, vec.y / dist, vec.z / dist]) };
}
