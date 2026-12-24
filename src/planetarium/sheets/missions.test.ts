import { expect, test } from 'vitest';
import { Course, type Paths, STEP } from '../live/courses';
import raw from '../live/paths.json' with { type: 'json' };
import { missions } from '../missions';
import type { Flight } from '../things/orrery';
import { delay, facts, far, known } from './missions';

const { paths } = raw as unknown as Paths;
const flight = (id: string): Flight => {
  const mission = missions.find((m) => m.id === id)!;
  return { mission, course: new Course(paths[id]!, STEP[mission.world ?? 'sun']), goals: [] };
};

test('says how far something is in words that somebody can keep in mind', () => {
  expect([412_000, 1_519_700, 24_300_000, 779_000_000, 25_460_000_000].map(far)).toEqual(['412,000 km', '1.52 million km', '24.3 million km', '779 million km', '25.5 billion km']);
});

test('says how long a signal takes', () => {
  expect([1.28, 5.1, 89, 300, 5000, 84_900].map(delay)).toEqual(['1.3 seconds', '5 seconds', '89 seconds', '5 minutes', '83 minutes', '23 h 35 min']);
});

test('only knows a date as well as it is known, and in the time of Greenwich', () => {
  expect(known('2031')).toBe('2031');
  expect(known('2029-04')).toBe('April 2029');
  expect(known('2016-09-08T23:05Z')).toBe('8 September 2016');
  expect(known('2022-09-26T23:14Z')).toBe('26 September 2022');
});

test('Voyager 1 is a whole day away for a signal, and makes 17 km in a second', () => {
  const day = facts(flight('voyager-1'), Date.UTC(2026, 10, 15, 12))!;
  expect(day.light / 3600).toBeGreaterThan(23.95);
  expect(day.light / 3600).toBeLessThan(24.05);
  // Seen from the sun, that is.
  expect(day.speed! / 3600).toBeGreaterThan(16.7);
  expect(day.speed! / 3600).toBeLessThan(17.1);
});

test('does not make up a speed that nobody has measured', () => {
  // It goes around Jupiter now, and much faster than Jupiter does.
  expect(facts(flight('juno'), Date.UTC(2026, 11, 24))!.speed).toBeNull();
  expect(facts(flight('webb'), Date.UTC(2026, 11, 24))!.speed).toBeNull();
  expect(facts(flight('cassini'), Date.UTC(2026, 11, 24))).toBeNull();
});
