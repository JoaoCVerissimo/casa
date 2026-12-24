import { expect, test } from 'vitest';
import { moment, there } from './zones';

const CASES = [
  ['Asia/Tokyo', '2026-12-24', 540, '2026-12-24T00:00Z'],
  ['America/New_York', '2026-07-01', 570, '2026-07-01T13:30Z'],
  ['Europe/Lisbon', '2026-03-30', 480, '2026-03-30T07:00Z'],
  ['Australia/Sydney', '2026-10-05', 600, '2026-10-04T23:00Z'],
  // Lisbon had an hour of its own back then: 36 minutes and 45 seconds behind Greenwich.
  ['Europe/Lisbon', '1890-01-01', 720, '1890-01-01T12:36:45Z'],
] as const;

test('what a clock shows somewhere else becomes a moment, and the other way around', () => {
  for (const [zone, day, minutes, when] of CASES) {
    expect(new Date(moment(zone, day, minutes)).toISOString()).toBe(new Date(when).toISOString());
    expect(there(zone, Date.parse(when))).toEqual({ day, minutes });
  }
});
