import { describe, expect, test } from 'vitest';
import { DAYS, easter, on, type DayId } from './calendar';

const at = (day: string, time = '12:00', zone = 'Z') => on(Date.parse(`${day}T${time}:00${zone}`)).map((it) => it.id);
/** Every day from one year to another, at noon. */
function* days(from: number, to: number): Generator<number> {
  for (let day = Date.UTC(from, 0, 1, 12); day < Date.UTC(to + 1, 0, 1); day += 86_400_000) yield day;
}

describe('Easter', () => {
  // From the lists of the United States Naval Observatory and of the Church of England, with the earliest and the latest there can be.
  test.each([
    [1818, 3, 22], [1943, 4, 25], [2000, 4, 23], [2008, 3, 23], [2016, 3, 27], [2019, 4, 21], [2024, 3, 31], [2025, 4, 20], [2026, 4, 5], [2027, 3, 28], [2028, 4, 16], [2029, 4, 1],
    [2030, 4, 21], [2031, 4, 13], [2032, 3, 28], [2033, 4, 17], [2034, 4, 9], [2035, 3, 25], [2036, 4, 13], [2037, 4, 5], [2038, 4, 25], [2039, 4, 10], [2040, 4, 1], [2049, 4, 18], [2285, 3, 22],
  ])('falls on the right Sunday in %i', (year, month, day) => {
    expect(easter(year)).toEqual([month, day]);
    expect(new Date(Date.UTC(year, month - 1, day)).getUTCDay()).toBe(0);
  });
});

describe('the days of the library', () => {
  test.each<[string, DayId[]]>([
    ['2026-12-07', []], ['2026-12-08', ['christmas']], ['2026-12-25', ['christmas']], ['2026-12-31', ['christmas', 'new-year']],
    ['2027-01-01', ['christmas', 'new-year']], ['2027-01-02', ['christmas']], ['2027-01-06', ['christmas']], ['2027-01-07', []],
    ['2027-03-25', []], ['2027-03-26', ['easter']], ['2027-03-28', ['easter']], ['2027-03-29', ['easter']], ['2027-03-30', []],
    ['2027-04-24', []], ['2027-04-25', ['carnations']], ['2027-04-26', []], ['2027-05-20', ['cake']], ['2027-05-21', []],
    ['2027-06-11', []], ['2027-06-12', ['saints']], ['2027-06-13', ['saints']], ['2027-06-14', []],
    ['2027-10-27', []], ['2027-10-31', ['pumpkins']], ['2027-11-01', []], ['2027-11-09', []], ['2027-11-11', ['chestnuts']], ['2027-11-12', []],
  ])('are the right ones on %s', (day, all) => expect(at(day)).toEqual(all));

  test('begin and end at midnight in Lisbon, in winter and in summer', () => {
    expect([at('2026-12-07', '23:59'), at('2026-12-08', '00:00')]).toEqual([[], ['christmas']]);
    expect([at('2027-05-19', '23:59', '+01:00'), at('2027-05-20', '00:00', '+01:00'), at('2027-05-20', '23:59', '+01:00'), at('2027-05-21', '00:00', '+01:00')]).toEqual([[], ['cake'], ['cake'], []]);
  });

  test('all come around every year, until the end of the century', () => {
    const seen = new Map<number, Set<string>>();
    for (const day of days(2026, 2100)) for (const { id } of on(day)) {
      const year = new Date(day).getUTCFullYear();
      seen.set(year, (seen.get(year) ?? new Set()).add(id));
    }
    expect(seen.size).toBe(75);
    for (const all of seen.values()) expect([...all].sort()).toEqual(DAYS.map((it) => it.id).sort());
  });

  test('never want the same place at the same time', () => {
    const both = new Set<string>();
    for (const day of days(2026, 2100)) {
      const all = on(day);
      const places = all.flatMap((it) => it.takes as readonly string[]);
      expect(new Set(places).size, `${new Date(day).toISOString().slice(0, 10)}: ${all.map((it) => it.id).join(' and ')}`).toBe(places.length);
      if (all.length > 1) both.add(all.map((it) => it.id).join(' and '));
    }
    // Once in this century, Easter Sunday is on 25 April.
    expect([...both].sort()).toEqual(['christmas and new-year', 'easter and carnations']);
  });

  test('leave the library alone for most of the year', () => {
    const special = [...days(2027, 2027)].filter((day) => on(day).length).length;
    expect(special).toBeLessThan(50);
  });
});
