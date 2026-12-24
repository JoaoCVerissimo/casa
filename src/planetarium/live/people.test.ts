import { expect, it } from 'vitest';
import { tidy } from './people';

it('lists who is up there, those who have been there longest first', () => {
  const all = tidy([
    { name: 'Somebody', agency: { abbrev: 'ESA' }, last_flight: '2026-10-01T12:00:00Z', type: { name: 'Government' } },
    { name: 'Somebody Else', agency: null, last_flight: '2026-07-01T12:00:00Z', type: { name: 'Private' } },
    // They are on that list as well.
    { name: 'A Doll', agency: { abbrev: 'SpX' }, last_flight: '2018-02-06T20:45:00Z', type: { name: 'Non-Human' } },
    { agency: { abbrev: 'NASA' }, last_flight: '2026-07-01T12:00:00Z' },
  ]);
  expect(all).toEqual([
    { name: 'Somebody Else', by: '', since: Date.UTC(2026, 6, 1, 12) },
    { name: 'Somebody', by: 'ESA', since: Date.UTC(2026, 9, 1, 12) },
  ]);
});
it('does not mind when nobody has written down since when', () => {
  expect(tidy([{ name: 'Somebody', last_flight: null }])).toEqual([{ name: 'Somebody', by: '', since: 0 }]);
});
