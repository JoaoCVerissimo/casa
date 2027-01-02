import { expect, test } from 'vitest';
import { ahead, iso, moments, said, seconds, stamp, wall } from './stamps';

const at = (zone: string, day: string, time: string) => moments(zone, day, time)!.at.map((t) => new Date(t).toISOString());

test('knows what a stamp means, by its length or because somebody says so', () => {
  expect(stamp('1700000000', null)).toEqual({ at: 1_700_000_000_000, unit: 'seconds' });
  expect(stamp('1700000000123', null)).toEqual({ at: 1_700_000_000_123, unit: 'milliseconds' });
  expect(stamp(' 1,700,000,000.5 ', null)).toEqual({ at: 1_700_000_000_500, unit: 'seconds' });
  expect(stamp('-1', null)).toEqual({ at: -1000, unit: 'seconds' });
  expect(stamp('1000', 'milliseconds')).toEqual({ at: 1000, unit: 'milliseconds' });
  for (const it of ['', 'now', '12:30', '1e9', '0x10', '1.2.3']) expect(stamp(it, null), it).toBeNull();
  expect([seconds(1_700_000_000_000), seconds(1_700_000_000_120), seconds(-1500)]).toEqual(['1700000000', '1700000000.120', '-1.500']);
});

test('agrees with what others have written down', () => {
  // POSIX has the first one, and the round ones were in the papers: https://en.wikipedia.org/wiki/Unix_time
  for (const [stamp, when] of [[0, '1970-01-01T00:00:00Z'], [1_000_000_000, '2001-09-09T01:46:40Z'], [1_234_567_890, '2009-02-13T23:31:30Z'], [2_147_483_647, '2038-01-19T03:14:07Z'], [-14_182_940, '1969-07-20T20:17:40Z']] as const) {
    expect(iso('UTC', stamp * 1000)).toBe(when);
    expect(moments('UTC', when.slice(0, 10), when.slice(11, 19))).toMatchObject({ at: [stamp * 1000] });
  }
  expect(iso('Asia/Kolkata', 0)).toBe('1970-01-01T05:30:00+05:30');
  expect(iso('America/New_York', 1_000_000_000_000)).toBe('2001-09-08T21:46:40-04:00');
  expect(said('Europe/Lisbon', 1_234_567_890_000)).toEqual({ when: expect.stringMatching(/^Friday,? 13 February 2009 at 23:31:30$/), off: 'UTC' });
  expect(said('Asia/Tokyo', 1_234_567_890_000)).toEqual({ when: expect.stringMatching(/^Saturday,? 14 February 2009 at 08:31:30$/), off: 'UTC+09:00' });
});

test('an hour that is missing in spring is missing', () => {
  // In Lisbon the clocks go from 01:00 to 02:00 on the last Sunday of March.
  expect(at('Europe/Lisbon', '2026-03-29', '00:59:59')).toEqual(['2026-03-29T00:59:59.000Z']);
  expect(at('Europe/Lisbon', '2026-03-29', '01:00:00')).toEqual([]);
  expect(at('Europe/Lisbon', '2026-03-29', '01:59:59')).toEqual([]);
  expect(at('Europe/Lisbon', '2026-03-29', '02:00:00')).toEqual(['2026-03-29T01:00:00.000Z']);
  const { instead } = moments('Europe/Lisbon', '2026-03-29', '01:30')!;
  expect(wall('Europe/Lisbon', instead)).toEqual({ day: '2026-03-29', time: '02:30:00' });
  // New York does it three weeks earlier, and an hour later.
  expect(at('America/New_York', '2026-03-08', '02:30:00')).toEqual([]);
  expect(at('America/New_York', '2026-03-08', '03:00:00')).toEqual(['2026-03-08T07:00:00.000Z']);
});

test('an hour that comes twice in autumn is there twice', () => {
  expect(at('Europe/Lisbon', '2026-10-25', '00:59:59')).toEqual(['2026-10-24T23:59:59.000Z']);
  expect(at('Europe/Lisbon', '2026-10-25', '01:00:00')).toEqual(['2026-10-25T00:00:00.000Z', '2026-10-25T01:00:00.000Z']);
  expect(at('Europe/Lisbon', '2026-10-25', '01:59:59')).toEqual(['2026-10-25T00:59:59.000Z', '2026-10-25T01:59:59.000Z']);
  expect(at('Europe/Lisbon', '2026-10-25', '02:00:00')).toEqual(['2026-10-25T02:00:00.000Z']);
  expect(['2026-10-25T00:30Z', '2026-10-25T01:30Z'].map((t) => iso('Europe/Lisbon', Date.parse(t)))).toEqual(['2026-10-25T01:30:00+01:00', '2026-10-25T01:30:00+00:00']);
});

test('knows the odd places as well', () => {
  // On Lord Howe Island it is only half an hour.
  expect(at('Australia/Lord_Howe', '2026-10-04', '02:15:00')).toEqual([]);
  expect(at('Australia/Lord_Howe', '2026-04-05', '01:45:00')).toHaveLength(2);
  // Samoa went to bed on the 29th of December 2011, and got up on the 31st.
  expect(at('Pacific/Apia', '2011-12-29', '23:59:59')).toEqual(['2011-12-30T09:59:59.000Z']);
  expect(at('Pacific/Apia', '2011-12-30', '12:00:00')).toEqual([]);
  expect(at('Pacific/Apia', '2011-12-31', '00:00:00')).toEqual(['2011-12-30T10:00:00.000Z']);
  // And nobody had a summer time in the year 99.
  expect(iso('UTC', moments('UTC', '0099-06-01', '12:00')!.at[0]!)).toBe('0099-06-01T12:00:00Z');
});

test('goes there and back again, all through a year and around every change', () => {
  const check = (zone: string, from: string, to: string, step: number) => {
    for (let t = Date.parse(from); t < Date.parse(to); t += step) {
      const { day, time } = wall(zone, t);
      expect(moments(zone, day, time)!.at, `${zone} ${day} ${time}`).toContain(t);
      expect(Date.parse(iso(zone, t))).toBe(t);
      expect(Math.abs(ahead(zone, t))).toBeLessThan(15 * 3_600_000);
    }
  };
  for (const zone of ['Europe/Lisbon', 'America/New_York', 'Australia/Lord_Howe', 'Asia/Kathmandu', 'Pacific/Chatham', 'UTC']) check(zone, '2026-01-01T00:07:30Z', '2027-01-01', 97_230_000);
  for (const [from, to] of [['2026-03-28T20:00Z', '2026-03-29T04:00Z'], ['2026-10-24T20:00Z', '2026-10-25T04:00Z']] as const) check('Europe/Lisbon', from, to, 600_000);
});

test('is not impressed by what is no time at all', () => {
  expect(moments('UTC', '2026-02-30', '12:00')).toBeNull();
  expect(moments('UTC', '', '12:00')).toBeNull();
  expect(moments('UTC', '2026-01-01', '')).toBeNull();
});
