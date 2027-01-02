import { expect, test } from 'vitest';
import { Course, type Paths, STEP } from './live/courses';
import raw from './live/paths.json' with { type: 'json' };
import { groupOf, last, missions, moment } from './missions';
import { AU, moonFrom, type Planet, planetAt, PLANETS } from './sky/orbits';
import { lost, whereIs } from './things/orrery';

const { paths } = raw as unknown as Paths;
const DAY = 86_400_000;
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

test('every mission has a path, and every path a mission', () => {
  expect(missions.map((m) => m.id).sort()).toEqual(Object.keys(paths).sort());
});

test('things happen one after the other, and each of them is something somebody would read', () => {
  for (const m of missions) {
    const when = m.stops.map(([w]) => moment(w));
    expect([m.id, when.every((t, i) => Number.isFinite(t) && (!i || t > when[i - 1]!))]).toEqual([m.id, true]);
    for (const text of [m.what, m.note ?? '.', ...m.stops.flatMap(([, , , what]) => what ?? [])]) expect(text).toMatch(/[.?]$/);
    // Something that is over has a moment worth looking at.
    if (m.end && moment(m.end) < Date.UTC(2026, 11, 24)) expect([m.id, !!m.best]).toEqual([m.id, true]);
    expect(m.page).toMatch(/^https:\/\//);
  }
});

test('what the list says is also what the path does', () => {
  let looked = 0;
  for (const m of missions) {
    if (m.world) continue;
    const it = new Course(paths[m.id]!, STEP.sun);
    for (const [when, name] of m.stops) {
      const planet = PLANETS.find((p) => new RegExp(`^(Past|At) (the )?${p}$`, 'i').test(name) || (p === 'earth' && /and the Earth$/.test(name)));
      if (!planet || moment(when) > it.till) continue;
      // If only the month is known, it has to happen in there somewhere.
      const [from, to] = when.length === 7 ? [moment(when) - 17 * DAY, moment(when) + 17 * DAY] : [moment(when) - DAY, moment(when) + DAY];
      let [near, at] = [Infinity, 0];
      for (let t = from - 40 * DAY; t <= to + 40 * DAY; t += DAY / 8) {
        if (t < it.from + 25 * DAY || t > it.till) continue;
        const d = far(it.at(t), planetAt(planet as Planet, t));
        if (d < near) [near, at] = [d, t];
      }
      looked++;
      // Jupiter has a long arm. And a car does not steer.
      expect([m.id, name, when, near < (planet === 'jupiter' ? 0.075 : m.craft === 'car' ? 0.055 : 0.02), at >= from && at <= to]).toEqual([m.id, name, when, true, true]);
    }
  }
  expect(looked).toBeGreaterThan(40);
});

test('what the path does is also on the list, so nobody flies past a planet without a word about it', () => {
  // These two come by so often that the list only has the first time and the last.
  const often = ['parker venus', 'bepicolombo mercury'];
  const missing = new Set<string>();
  for (const m of missions) {
    if (m.world) continue;
    const it = new Course(paths[m.id]!, STEP.sun);
    const told = (t: number) => m.stops.some(([when]) => Math.abs(moment(when) - t) < DAY * (when.length === 4 ? 184 : when.length === 7 ? 17 : 1.5));
    for (const planet of PLANETS) {
      if (often.includes(`${m.id} ${planet}`)) continue;
      for (let t = it.from; t < it.till; ) {
        const near = far(it.at(t), planetAt(planet, t));
        if (near < 0.002 && !told(t)) missing.add(`${m.id} at ${planet}, ${new Date(t).toISOString().slice(0, 10)}`);
        // Not even Parker and Mercury get closer to each other by more than 0.15 in a day. So nothing far away needs a look every hour.
        t += DAY * Math.max(1 / 24, near / 0.15);
      }
    }
  }
  expect([...missing]).toEqual([]);
});

test('DART was as fast as its path says', () => {
  const { stops } = missions.find((m) => m.id === 'dart')!;
  const said = Number(/^At ([\d.]+) kilometres a second\.$/.exec(stops.at(-1)![3]!)![1]);
  const [it, there] = [new Course(paths.dart!, STEP.sun), new Course(paths.dart!.goals!.didymos!, STEP.sun)];
  const fast = (far(it.way(it.till), there.way(it.till)) * AU) / 86_400;
  expect(Math.abs(fast - said)).toBeLessThan(0.05);
});

test('and so does what flies to an asteroid, or around the moon', () => {
  for (const [id, goal, when] of [['new-horizons', 'pluto', '2015-07-14'], ['new-horizons', 'arrokoth', '2019-01-01'], ['hera', 'didymos', '2026-11-04'], ['dart', 'didymos', '2022-09-26'], ['osiris', 'bennu', '2018-12-03'], ['osiris', 'apophis', '2029-04'], ['rosetta', 'comet', '2014-08-06'], ['lucy', 'eurybates', '2027-08-11'], ['lucy', 'polymele', '2027-09-15'], ['lucy', 'leucus', '2028-04-18'], ['lucy', 'orus', '2028-11-11'], ['lucy', 'patroclus', '2033-02-27']] as const) {
    const [it, there] = [new Course(paths[id]!, STEP.sun), new Course(paths[id]!.goals![goal]!, STEP.sun)];
    const t = moment(when);
    expect([id, goal, far(it.at(t), there.at(t)) < 0.03 * Math.max(1, Math.hypot(...it.at(t)) / 5)]).toEqual([id, goal, true]);
  }
  for (const [id, when, km] of [['artemis-2', '2026-04-06T23:01Z', 8.3], ['artemis-1', '2022-11-21', 1.9], ['artemis-1', '2022-12-05', 1.9]] as const) {
    const it = new Course(paths[id]!, STEP.earth);
    const near = Math.min(...Array.from({ length: 193 }, (_, i) => moment(when) + (i - 96) * 450_000).map((t) => far(it.at(t), moonFrom(t))));
    expect([id, when, near < km + 1.5]).toEqual([id, when, true]);
  }
});

test('knows who is on the way and who is over', () => {
  const now = Date.UTC(2026, 11, 24, 12);
  const group = (id: string, at = now) => groupOf(missions.find((m) => m.id === id)!, at);
  expect(['clipper', 'psyche', 'mmx', 'escapade', 'juice', 'osiris', 'lucy'].map((id) => group(id))).toEqual(Array.from({ length: 7 }, () => 'fly'));
  expect(['starman', 'parker', 'bepicolombo', 'hera', 'juno', 'perseverance'].map((id) => group(id))).toEqual(Array.from({ length: 6 }, () => 'work'));
  expect(['voyager-1', 'voyager-2', 'new-horizons'].map((id) => group(id))).toEqual(Array.from({ length: 3 }, () => 'leave'));
  expect(['webb', 'roman'].map((id) => group(id))).toEqual(['near', 'near']);
  expect(['artemis-1', 'artemis-2', 'dart', 'cassini', 'galileo', 'rosetta'].map((id) => group(id))).toEqual(Array.from({ length: 6 }, () => 'over'));
  expect(group('clipper', Date.UTC(2031, 0, 1))).toBe('work');
  const clipper = missions.find((m) => m.id === 'clipper')!;
  expect(clipper.stops[last(clipper, now)]![2]).toBe('On the way to Jupiter');
  expect(clipper.stops[last(clipper, Date.UTC(2025, 5, 1))]![2]).toBe('On the way back to the Earth');
});

test('nothing jumps when a path ends, and nobody pretends to know what nobody knows', () => {
  const flight = (id: string) => {
    const mission = missions.find((m) => m.id === id)!;
    const step = STEP[mission.world ?? 'sun'];
    return { mission, course: new Course(paths[id]!, step), goals: Object.entries(paths[id]!.goals ?? {}).map(([name, p]) => ({ id: name, name, course: new Course(p, step) })) };
  };
  for (const id of ['psyche', 'hera', 'juno', 'cassini', 'galileo', 'juice', 'clipper', 'bepicolombo', 'perseverance', 'escapade']) {
    const it = flight(id);
    const { till } = it.course;
    expect([id, far(whereIs(it, till - 60_000)!, whereIs(it, till + 60_000)!) < 0.035, lost(it, till + DAY)]).toEqual([id, true, false]);
  }
  expect(lost(flight('mmx'), Date.UTC(2027, 5, 1))).toBe(true);
  expect(lost(flight('hera'), Date.UTC(2029, 0, 1))).toBe(true);
  expect(whereIs(flight('cassini'), Date.UTC(2018, 0, 1))).toBeNull();
});
