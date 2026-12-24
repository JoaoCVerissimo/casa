import { expect, test } from 'vitest';
import { AU, planetAt } from '../sky/orbits';
import { Course, type Paths, STEP } from './courses';
import raw from './paths.json' with { type: 'json' };

const { paths } = raw as unknown as Paths;
const course = (id: string, world: keyof typeof STEP = 'sun') => new Course(paths[id]!, STEP[world]);
const at = (text: string) => Date.parse(`${text}Z`);
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

test('everybody leaves from here', () => {
  for (const id of Object.keys(paths)) {
    if (['artemis-1', 'artemis-2', 'webb', 'roman'].includes(id)) continue;
    const it = course(id);
    expect([id, far(it.at(it.from), planetAt('earth', it.from)) < 0.012]).toEqual([id, true]);
  }
});

test('they are where they have to be, when they fly past somebody', () => {
  // Within a few millions of kilometres: none of that would be seen on the table.
  for (const [id, planet, when] of [
    ['voyager-1', 'jupiter', '1979-03-05T12:00'], ['voyager-1', 'saturn', '1980-11-12T23:00'], ['voyager-2', 'uranus', '1986-01-24T18:00'], ['voyager-2', 'neptune', '1989-08-25T04:00'],
    ['new-horizons', 'jupiter', '2007-02-28T05:43'], ['clipper', 'mars', '2025-03-01T17:57'], ['clipper', 'earth', '2026-12-03T21:15'], ['psyche', 'mars', '2026-05-15T19:28'],
    ['juice', 'venus', '2025-08-31T05:28'], ['parker', 'venus', '2024-11-06T18:00'], ['bepicolombo', 'mercury', '2025-01-08T06:00'], ['juno', 'jupiter', '2016-07-04T12:00'],
    ['cassini', 'saturn', '2004-06-30T00:00'], ['galileo', 'jupiter', '1995-12-06T00:00'], ['perseverance', 'mars', '2021-02-17T20:00'], ['juice', 'jupiter', '2031-07-19T00:00'],
  ] as const) {
    const t = at(when);
    expect([id, when, Math.round(far(course(id).at(t), planetAt(planet, t)) * 100) <= 3]).toEqual([id, when, true]);
  }
});

test('knows how fast they are', () => {
  const kmh = (way: readonly number[]) => (Math.hypot(way[0]!, way[1]!, way[2]!) * AU) / 24;
  // Voyager 1 leaves with 17 kilometres a second, and is a hundred and seventy times as far away as the sun.
  const v = course('voyager-1');
  expect(kmh(v.way(at('2026-12-24T12:00'))) / 3600).toBeCloseTo(16.9, 0);
  expect(Math.hypot(...v.at(at('2026-12-24T12:00')))).toBeGreaterThan(170);
  expect(Math.hypot(...v.at(at('2026-12-24T12:00')))).toBeLessThan(174);
  // On this day in 2024, Parker was the fastest thing that people have ever made: some 690,000 km/h.
  const p = course('parker');
  const fast = Math.max(...Array.from({ length: 49 }, (_, i) => kmh(p.way(at('2024-12-24T00:00') + i * 1_800_000))));
  expect(fast).toBeGreaterThan(660_000);
  expect(fast).toBeLessThan(720_000);
  expect(p.reach()[0]).toBeCloseTo(0.0459, 2);
});

test('four people went around the moon, and nobody was ever further away', () => {
  const it = course('artemis-2', 'earth');
  expect(it.reach()[1]).toBeGreaterThan(412.5);
  expect(it.reach()[1]).toBeLessThan(413.8);
  expect(Math.hypot(...it.at(at('2026-04-06T23:05')))).toBeCloseTo(413.1, 0);
});

test('goes on without a jump, and a line through it is no longer than it has to be', () => {
  for (const id of ['parker', 'voyager-2', 'starman', 'bepicolombo']) {
    const it = course(id);
    const t = it.moments();
    expect([id, t.length < 5000, t.every((v, i) => !i || v > t[i - 1]!), t.at(-1)]).toEqual([id, true, true, it.till]);
    const step = (it.till - it.from) / 5000;
    for (let i = 0; i < 5000; i++) {
      const [a, b] = [it.at(it.from + i * step), it.at(it.from + (i + 1) * step)];
      // Nobody goes further in a day than the fastest of them does.
      expect(far(a, b) / (step / 86_400_000)).toBeLessThan(0.12);
    }
  }
});
