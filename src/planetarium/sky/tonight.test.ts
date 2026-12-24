import { Body } from 'astronomy-engine';
import { describe, expect, test } from 'vitest';
import { figures } from './catalogue';
import { LISBON, wayTo } from './heaven';
import { chance, course, covered, daylight, figureAt, moonDark, moonIn, night, phase, raining, shower, type Shower, sightings, starAt, sunCovered, sunIn } from './tonight';

const at = (when: string) => Date.parse(`${when}Z`);
/** To the minute, rounded the way an almanac does. */
const minute = (t: number | null) => (t === null ? 'never' : new Date(Math.round(t / 60_000) * 60_000).toISOString().slice(0, 16));
const near = (t: number | null, when: string, minutes = 1) => expect(Math.abs((t ?? NaN) - at(when)), `${minute(t)} instead of ${when}`).toBeLessThanOrEqual(minutes * 60_000);
const TROMSO = { lat: 69.65, lon: 18.96 };
const SYDNEY = { lat: -33.8688, lon: 151.2093 };

/* Lisbon on 24 December 2026, from the US Naval Observatory: https://aa.usno.navy.mil/data/api */
test('the sun and the moon keep to the almanac', () => {
  near(night(at('2026-12-24T02:00'), LISBON).rise, '2026-12-24T07:52');
  near(night(at('2026-12-24T22:00'), LISBON).set, '2026-12-24T17:20');
  const moon = course(Body.Moon, at('2026-12-24T01:30'), LISBON);
  expect(moon.up).toBe(true);
  near(moon.set, '2026-12-24T08:30');
  near(moon.top, '2026-12-24T00:34');
  near(course(Body.Moon, at('2026-12-24T12:00'), LISBON).rise, '2026-12-24T17:49');
  near(phase(at('2026-12-20T12:00')).full, '2026-12-24T01:28');
});

describe('a night', () => {
  test('belongs to the evening before and the morning after', () => {
    // At noon, it is about to change to the next one.
    expect(minute(night(at('2026-12-24T11:00'), LISBON).middle).slice(0, 10)).toBe('2026-12-24');
    expect(minute(night(at('2026-12-24T14:00'), LISBON).middle).slice(0, 10)).toBe('2026-12-25');
  });
  test('is not the same everywhere', () => {
    const summer = night(at('2026-06-21T00:00'), TROMSO);
    expect(summer).toMatchObject({ set: null, rise: null, dark: null });
    expect(summer.low).toBeGreaterThan(0);
    const winter = night(at('2026-12-21T00:00'), TROMSO);
    expect(winter).toMatchObject({ set: null, rise: null });
    expect(winter.low).toBeLessThan(-40);
    expect(winter.dark).not.toBeNull();
    // In Berlin it does not get really dark in June, but the sun goes down all the same.
    const berlin = night(at('2026-06-21T00:00'), { lat: 52.52, lon: 13.4 });
    expect(berlin.dark).toBeNull();
    expect(berlin.set).not.toBeNull();
  });
});

test('what never sets and what never comes up', () => {
  const [polaris, acrux] = [wayTo(37.95, 89.26), wayTo(186.65, -63.1)];
  const t = at('2026-12-24T01:30');
  expect(course(starAt(polaris), t, LISBON)).toMatchObject({ up: true, rise: null, set: null });
  const cross = course(starAt(acrux), t, LISBON);
  expect(cross).toMatchObject({ up: false, rise: null, set: null });
  expect(cross.high).toBeLessThan(0);
  expect(course(starAt(acrux), t, SYDNEY)).toMatchObject({ up: true, rise: null, set: null });
  // On the other side of the world, everything is highest in the north.
  expect(course(starAt(wayTo(101.287, -16.716)), t, SYDNEY).from % 359).toBeLessThan(1);
});

test('the planets of a night, the brightest one first', () => {
  const t = at('2026-12-24T01:30');
  const all = sightings(night(t, LISBON), LISBON);
  expect(all.map((p) => p.id)).toEqual(['venus', 'jupiter', 'mars', 'saturn', 'uranus']);
  const [venus, jupiter, , saturn] = all as [(typeof all)[0], (typeof all)[0], (typeof all)[0], (typeof all)[0]];
  // Venus is the morning star, and Saturn is there when it gets dark.
  expect([venus.dusk, venus.dawn, saturn.dusk, saturn.dawn]).toEqual([false, true, true, false]);
  expect(jupiter.way).toBeGreaterThan(170);
  expect(jupiter.way).toBeLessThan(190);
  // In the middle of the summer there is no night in Tromsø, and nothing to see in it.
  const light = at('2026-06-21T00:00');
  expect(sightings(night(light, TROMSO), TROMSO)).toEqual([]);
});

test('the moon has a name for each of its shapes', () => {
  expect(['2027-01-07T20:00', '2027-01-10T12:00', '2027-01-15T18:00', '2027-01-18T12:00', '2027-01-22T12:00', '2027-01-26T12:00', '2027-02-02T12:00'].map((d) => phase(at(d)).name)).toEqual([
    'New moon', 'A thin moon, and growing', 'Half a moon, and growing', 'More than half a moon, and growing', 'Full moon', 'More than half a moon, and shrinking', 'A thin moon, and shrinking',
  ]);
});

describe('what comes next', () => {
  // The dates are those of the International Meteor Organization for 2027.
  test('showers of meteors', () => {
    const list: [string, string][] = [];
    for (let t = at('2027-01-01T00:00'); list.length < 9; ) {
      const it = shower(t, LISBON)!;
      list.push([it.name, new Date(it.at).toISOString().slice(5, 10)]);
      t = it.at + 2 * 86_400_000;
    }
    expect(list).toEqual([['Quadrantids', '01-04'], ['Lyrids', '04-23'], ['Eta Aquariids', '05-06'], ['Delta Aquariids', '07-31'], ['Perseids', '08-13'], ['Orionids', '10-22'], ['Leonids', '11-18'], ['Geminids', '12-14'], ['Ursids', '12-23']]);
  });
  test('says how many of them one can hope for from there', () => {
    const [north, south] = [LISBON, SYDNEY].map((from) => shower(at('2027-07-30T00:00'), from)!) as [Shower, Shower];
    expect([north.name, south.name]).toEqual(['Delta Aquariids', 'Delta Aquariids']);
    // They come from the south, so there are more of them down there.
    expect(south.many).toBeGreaterThan(north.many);
    // The Perseids hardly come up in Sydney.
    expect(shower(at('2027-08-10T00:00'), LISBON)!.name).toBe('Perseids');
    expect(shower(at('2027-08-10T00:00'), SYDNEY)!.name).not.toBe('Perseids');
  });
  test('eclipses of the sun', () => {
    // In August 2026 it was total in A Coruña, and in August 2027 it will be for more than six minutes in Luxor.
    expect(sunCovered(at('2026-06-01T00:00'), { lat: 43.3623, lon: -8.4115 })!.kind).toBe('total');
    const luxor = sunCovered(at('2027-01-01T00:00'), { lat: 25.69, lon: 32.64 })!;
    expect([luxor.kind, new Date(luxor.at).toISOString().slice(0, 10)]).toEqual(['total', '2027-08-02']);
    let dark = 0;
    for (let t = luxor.at - 300_000; t < luxor.at + 300_000; t += 1000) if (covered(t, { lat: 25.69, lon: 32.64 }) === 1) dark++;
    expect(dark).toBeGreaterThan(6 * 60);
    expect(dark).toBeLessThan(6.6 * 60);
    const lisbon = sunCovered(at('2027-06-01T00:00'), LISBON)!;
    expect(lisbon.kind).toBe('partial');
    expect(lisbon.much).toBeCloseTo(0.92, 1);
  });
  test('eclipses of the moon, even when it only comes up in the middle of one', () => {
    // On New Year's Eve of 2028, it is already dark when it comes up over Lisbon.
    const it = moonDark(at('2028-12-01T00:00'), LISBON)!;
    expect(new Date(it.at).toISOString().slice(0, 10)).toBe('2028-12-31');
    near(it.from, minute(course(Body.Moon, at('2028-12-31T12:00'), LISBON).rise), 1);
    expect(moonDark(at('2029-06-01T00:00'), LISBON)).toMatchObject({ kind: 'total' });
  });
});

test('signs, and what the sun really stands in front of', () => {
  expect(sunIn(at('2026-12-24T12:00'))).toEqual({ sign: 'Capricorn', figure: 'Sagittarius' });
  // Nobody has this one in a horoscope.
  expect(sunIn(at('2026-12-05T12:00'))).toEqual({ sign: 'Sagittarius', figure: 'Ophiuchus' });
  expect(sunIn(at('1995-08-01T12:00'))).toEqual({ sign: 'Leo', figure: 'Cancer' });
  expect(figureAt(wayTo(83, -5))).toBe('Orion');
});

describe('the moon in a night', () => {
  test('stays up all night when it is full', () => {
    const it = moonIn(night(at('2026-12-24T01:00'), LISBON), LISBON)!;
    expect([it.dusk, it.dawn]).toEqual([true, true]);
    near(it.best, '2026-12-24T00:34', 10);
    expect(it.high).toBeGreaterThan(75);
  });
  test('goes down early when it grows, and comes up late when it shrinks', () => {
    const grows = moonIn(night(at('2026-12-16T22:00'), LISBON), LISBON)!;
    expect([grows.dusk, grows.dawn]).toEqual([true, false]);
    const shrinks = moonIn(night(at('2026-12-31T22:00'), LISBON), LISBON)!;
    expect([shrinks.dusk, shrinks.dawn]).toEqual([false, true]);
  });
  test('is not there when it is new', () => expect(moonIn(night(at('2026-12-09T00:00'), LISBON), LISBON)).toBeNull());
  test('never counts the time in which it is down', () => {
    // Far in the north, it can go down and come up again before the sun does.
    for (const ground of [TROMSO, LISBON, SYDNEY]) {
      for (let day = 0; day < 60; day++) {
        const dark = night(at('2026-01-01T00:00') + day * 86_400_000, ground);
        const it = moonIn(dark, ground);
        if (!it) continue;
        for (const k of [0.1, 0.5, 0.9]) expect(course(Body.Moon, it.from + (it.to - it.from) * k, ground).up).toBe(true);
      }
    }
  });
});

test('knows when to look for something', () => {
  const tonight = night(at('2026-12-24T01:00'), LISBON);
  // Betelgeuse is highest in the middle of the night, so that is when to look.
  const best = chance(starAt(wayTo(88.79, 7.41)), 0.5, tonight, LISBON)!;
  expect(best.up).toBeCloseTo(90 - LISBON.lat + 7.4, 0);
  expect(Math.abs(best.from - 180)).toBeLessThan(6);
  near(best.at, '2026-12-24T00:23', 10);
  // Venus is highest in daylight, so it is right before the sun comes up.
  const venus = chance(Body.Venus, -4.5, tonight, LISBON)!;
  near(venus.at, '2026-12-24T07:30', 16);
  // The Southern Cross never comes up here, and Antares is behind the sun.
  expect(chance(starAt(wayTo(186.6, -63.1)), 0.8, tonight, LISBON)).toBeNull();
  expect(chance(starAt(wayTo(247.35, -26.43)), 1, night(at('2026-12-01T00:00'), LISBON), LISBON)).toBeNull();
});

test('knows how high the sun is, from noon to noon', () => {
  const up = daylight(night(at('2026-12-24T01:00'), LISBON), LISBON, 48);
  expect(up).toHaveLength(49);
  expect(up[0]).toBeCloseTo(90 - LISBON.lat - 23.42, 0);
  expect(up[24]).toBeCloseTo(-(90 - LISBON.lat) - 23.42, 0);
  expect(up[48]).toBeCloseTo(up[0]!, 0);
});

test('it rains shooting stars on the days that everybody waits for, and not in between', () => {
  const [perseids, geminids] = [raining(at('2026-08-12T23:00'))!, raining(at('2026-12-14T02:00'))!];
  expect([perseids.figure, geminids.figure]).toEqual(['Perseus', 'Gemini']);
  expect(raining(at('2026-12-24T01:00'))?.figure, 'the Ursids, which few people know about').toBe('Ursa Minor');
  expect(raining(at('2026-12-28T01:00'))).toBeNull();
  expect(raining(at('2026-02-20T01:00'))).toBeNull();
  // Every year anew, and a thousand years ago as well as today, by the stars and not by the calendar.
  for (const year of [1995, 2026, 2044]) expect(raining(at(`${year}-08-13T00:00`))?.figure, String(year)).toBe('Perseus');
  // The place they come from is in the figure they are named after, or right next to it.
  for (let day = 0; day < 365; day++) {
    const it = raining(at('2027-01-01T00:00') + day * 86_400_000);
    if (!it) continue;
    const { way } = figures.find((f) => f.latin === it.figure)!;
    expect(way[0] * it.way[0] + way[1] * it.way[1] + way[2] * it.way[2], it.figure).toBeGreaterThan(Math.cos((26 * Math.PI) / 180));
  }
});
