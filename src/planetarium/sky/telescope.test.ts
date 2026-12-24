import { describe, expect, test } from 'vitest';
import { LISBON } from './heaven';
import { shadow } from './moon';
import { before, moonsOfJupiter, view } from './telescope';

/** The night to Christmas Eve of 2026, at one o'clock in the time of Greenwich. JPL Horizons has been asked about the same moment. */
const now = Date.UTC(2026, 11, 24, 1);
const deg = (v: number) => ((v * 180) / Math.PI + 360) % 360;

describe('the planets, as JPL Horizons sees them', () => {
  test('are as large as they should be, and lit as much', () => {
    for (const [id, across, lit] of [['mercury', 4.679, 0.9913], ['venus', 28.139, 0.4416], ['mars', 9.57, 0.9178], ['jupiter', 41.918, 0.9943], ['saturn', 17.952, 0.9973], ['uranus', 3.796, 0.9998], ['neptune', 2.286, 0.9997]] as const) {
      const it = view(id, now, LISBON);
      expect(it.across, id).toBeCloseTo(across, 1);
      expect(it.lit, id).toBeCloseTo(lit, 3);
      // What we see of the light is the same thing in another way.
      expect((1 + it.light[2]) / 2, id).toBeCloseTo(lit, 2);
    }
  });
  test('have their north pole where it should be', () => {
    // From the north by the east, and the east is on the left.
    for (const [id, angle] of [['mercury', 6.68], ['venus', 16.9], ['mars', 15.12], ['jupiter', 22.19], ['saturn', 3.51], ['uranus', 285.25], ['neptune', 316.66]] as const) {
      expect(Math.abs(deg(view(id, now, LISBON).angle) - angle), id).toBeLessThan(0.3);
    }
    // They measure from the ground up, and not from the middle. For the rings, only the middle counts.
    expect((Math.asin(view('saturn', now, LISBON).lean) * 180) / Math.PI).toBeCloseTo((Math.atan(Math.tan((-7.623 * Math.PI) / 180) * 0.902 ** 2) * 180) / Math.PI, 1);
  });
});

test('the four moons of Jupiter are where JPL Horizons sees them', () => {
  const them = moonsOfJupiter(now);
  const { angle: a, across } = view('jupiter', now, LISBON);
  // In seconds of arc, to the east and to the north. In our picture, the north of Jupiter is up, and not the north of the sky.
  for (const [id, east, north] of [['io', 105.389, -42.63], ['europa', -109.179, 41.617], ['ganymede', 105.919, -41.341], ['callisto', 510.585, -206.538]] as const) {
    const it = them.find((m) => m.id === id)!;
    expect(it.is).toBe('beside');
    expect(Math.abs((-it.x * Math.cos(a) + it.y * Math.sin(a)) * (across / 2) - east), id).toBeLessThan(0.9);
    expect(Math.abs((it.x * Math.sin(a) + it.y * Math.cos(a)) * (across / 2) - north), id).toBeLessThan(0.9);
    // They go around it like the hands of a clock around its middle, seen from the edge.
    expect(Math.abs(it.y)).toBeLessThan(0.6);
  }
});

test('now and then, one of the four is in front of Jupiter, behind it, or in its shadow', () => {
  const seen = new Set<string>();
  for (let h = 0; h < 24 * 12; h++) for (const m of moonsOfJupiter(now + h * 3_600_000)) seen.add(`${m.id} ${m.is}`);
  for (const id of ['io', 'europa', 'ganymede']) for (const is of ['beside', 'before', 'behind', 'dark']) expect(seen, `${id} ${is}`).toContain(`${id} ${is}`);
});

test('the moon only gets into the way of the sun when it should', () => {
  // On 2 August 2027 it covers nearly all of the sun over Lisbon. The day after, it is somewhere else.
  const it = before(Date.UTC(2027, 7, 2, 8, 44), LISBON)!;
  expect(it.r).toBeGreaterThan(1);
  expect(Math.hypot(it.x, it.y)).toBeLessThan(0.25);
  expect(before(Date.UTC(2027, 7, 3, 8, 44), LISBON)).toBeNull();
});

test('the moon only gets into the shadow of the earth when it should', () => {
  // All of it on New Year’s Eve of 2028, and nothing of it at any other full moon of that winter.
  const it = shadow(Date.UTC(2028, 11, 31, 16, 52))!;
  expect(Math.hypot(...it.off) + 1737).toBeLessThan(it.wide);
  expect(shadow(Date.UTC(2028, 11, 2, 1, 40))).toBeNull();
  expect(shadow(Date.UTC(2029, 0, 15, 12))).toBeNull();
});
