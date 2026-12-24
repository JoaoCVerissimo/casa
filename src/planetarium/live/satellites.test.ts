import { describe, expect, it } from 'vitest';
import { LISBON, under } from '../sky/heaven';
import { above, lookAt, passes, pathOf, placed, rows, sunny, sunOver, wayTo } from './satellites';

/** What CelesTrak said on 23 December 2026. */
const CSV = `OBJECT_NAME,OBJECT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,EPHEMERIS_TYPE,CLASSIFICATION_TYPE,NORAD_CAT_ID,ELEMENT_SET_NO,REV_AT_EPOCH,BSTAR,MEAN_MOTION_DOT,MEAN_MOTION_DDOT
ISS (ZARYA),1998-067A,2026-12-23T12:15:03.526272,15.4996445,.0006747,51.6328,83.0428,159.0065,201.1202,0,U,25544,999,60110,.81399E-4,.4187E-4,0
CSS (TIANHE),2021-035A,2026-12-23T04:02:43.157184,15.59395813,.00053751,41.4694,253.5119,111.1292,249.0121,0,U,48274,999,32268,.97873401E-4,.763E-4,0`;
const [iss, css] = rows(CSV).map((r) => pathOf(r)!) as [NonNullable<ReturnType<typeof pathOf>>, NonNullable<ReturnType<typeof pathOf>>];
const evening = Date.parse('2026-12-23T18:00:00Z');

it('reads the table', () => {
  expect([iss.name, iss.number, iss.id]).toEqual(['ISS (ZARYA)', '1998-067A', 25544]);
  expect(iss.epoch).toBe(Date.parse('2026-12-23T12:15:03.526Z'));
  expect(rows('A,B\n1,2\n3\n"x",y')).toEqual([{ A: '1', B: '2' }, { A: 'x', B: 'y' }]);
});

it('puts the space station where somebody else has it, too', () => {
  // This is what api.wheretheiss.at said at that second.
  const it = above(iss, 1798069783_000)!;
  expect(it.lat).toBeCloseTo(4.9008, 1);
  expect(it.lon).toBeCloseTo(166.8201, 1);
  expect(Math.abs(it.high - 412.56)).toBeLessThan(2);
  expect(Math.abs(it.fast - 27603)).toBeLessThan(40);
});

it('knows how to look from one place to another', () => {
  const up = lookAt(LISBON, { ...LISBON, high: 400, fast: 0 });
  expect(up.up).toBeGreaterThan(89.5);
  expect(up.far).toBeCloseTo(400, 0);
  const north = lookAt(LISBON, { lat: LISBON.lat + 6, lon: LISBON.lon, high: 400, fast: 0 });
  expect(Math.min(north.from, 360 - north.from)).toBeLessThan(1);
  expect(north.up).toBeGreaterThan(20);
  expect(lookAt(LISBON, { lat: LISBON.lat, lon: LISBON.lon + 6, high: 400, fast: 0 }).from).toBeCloseTo(88, 0);
  expect(Math.hypot(...placed({ lat: 90, lon: 0 }))).toBeCloseTo(6356.752, 1);
  expect([0, 44, 91, 181, 359, 225].map(wayTo)).toEqual(['north', 'north-east', 'east', 'south', 'north', 'south-west']);
});

it('knows when it is dark up there', () => {
  const noon = { lat: 0, lon: 0 };
  expect(sunny({ lat: 0, lon: 0, high: 400, fast: 0 }, noon)).toBe(true);
  expect(sunny({ lat: 0, lon: 180, high: 400, fast: 0 }, noon)).toBe(false);
  // Right after the sun has gone down on the ground, it still shines up there.
  expect(sunOver({ lat: 0, lon: 100 }, noon)).toBeCloseTo(-10, 5);
  expect(sunny({ lat: 0, lon: 100, high: 400, fast: 0 }, noon)).toBe(true);
  expect(sunny({ lat: 0, lon: 115, high: 400, fast: 0 }, noon)).toBe(false);
  // Far out, the shadow is over: where the clocks of television satellites are, it is only a short night.
  expect(sunny({ lat: 0, lon: 170, high: 35_786, fast: 0 }, noon)).toBe(true);
  expect(sunny({ lat: 0, lon: 178, high: 35_786, fast: 0 }, noon)).toBe(false);
});

describe('coming by', () => {
  const all = passes(iss, LISBON, evening, 72, under);
  it('finds every time it does', () => {
    expect(all.length).toBeGreaterThan(8);
    for (const p of all) {
      expect(p.set - p.rise).toBeGreaterThan(4 * 60_000);
      expect(p.set - p.rise).toBeLessThan(12 * 60_000);
      expect(p.top).toBeGreaterThan(p.rise);
      expect(p.top).toBeLessThan(p.set);
      expect(Math.abs(lookAt(LISBON, above(iss, p.rise)!).up)).toBeLessThan(0.1);
      expect(Math.abs(lookAt(LISBON, above(iss, p.set)!).up)).toBeLessThan(0.1);
      // It always comes from somewhere in the west.
      expect(p.ways[0]).toBeGreaterThan(180);
      const near = [-20_000, 20_000].map((d) => lookAt(LISBON, above(iss, p.top + d)!).up);
      for (const up of near) expect(up).toBeLessThan(p.up);
    }
  });
  it('misses none of them, whoever looks every ten seconds', () => {
    let many = 0;
    let best = -90;
    for (let t = evening; t < evening + 72 * 3_600_000; t += 10_000) {
      const { up } = lookAt(LISBON, above(iss, t)!);
      if (up > 0) best = Math.max(best, up);
      else {
        if (best >= 10) many++;
        best = -90;
      }
    }
    expect(all.length).toBe(many);
  });
  it('says when there is something to see, and that is only in the dark', () => {
    for (const path of [iss, css])
      for (const p of passes(path, LISBON, evening, 24 * 9, under)) {
        if (!p.seen) continue;
        for (const t of p.seen) {
          expect(sunOver(LISBON, under(t))).toBeLessThan(-3.9);
          expect(sunny(above(path, t)!, under(t))).toBe(true);
        }
      }
  });
});
