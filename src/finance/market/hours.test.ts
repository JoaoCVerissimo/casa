import { describe, expect, test } from 'vitest';
import { moment } from '../../lib/zones';
import { easter, EXCHANGES, later, said, sessions, special, state, when, work, type City, type Exchange } from './hours';

const all = Object.fromEntries(EXCHANGES.map((e) => [e.id, e as Exchange])) as Record<City, Exchange>;
/** Every weekday of a year on which somebody stays at home, and those on which they leave early. */
function year(id: City, y: number): { closed: string[]; short: string[] } {
  const [closed, short]: string[][] = [[], []];
  for (let day = `${y}-01-01`; day < `${y + 1}`; day = later(day, 1)) {
    const it = special(all[id], day);
    if (it) (it.until === undefined ? closed! : short!).push(day.slice(5));
  }
  return { closed: closed!, short: short! };
}

describe('the holidays, against the calendars the exchanges have published', () => {
  // https://www.nyse.com/markets/hours-calendars
  test('New York', () => {
    expect(year('new-york', 2026)).toEqual({ closed: ['01-01', '01-19', '02-16', '04-03', '05-25', '06-19', '07-03', '09-07', '11-26', '12-25'], short: ['11-27', '12-24'] });
    expect(year('new-york', 2027)).toEqual({ closed: ['01-01', '01-18', '02-15', '03-26', '05-31', '06-18', '07-05', '09-06', '11-25', '12-24'], short: ['11-26'] });
    // The first of January is a Saturday, and nobody makes up for that.
    expect(year('new-york', 2028)).toEqual({ closed: ['01-17', '02-21', '04-14', '05-29', '06-19', '07-04', '09-04', '11-23', '12-25'], short: ['07-03', '11-24'] });
  });

  // The bank holidays from https://www.gov.uk/bank-holidays.json, the short days from https://www.londonstockexchange.com/equities-trading/business-days
  test('London', () => {
    expect(year('london', 2026)).toEqual({ closed: ['01-01', '04-03', '04-06', '05-04', '05-25', '08-31', '12-25', '12-28'], short: ['12-24', '12-31'] });
    expect(year('london', 2027)).toEqual({ closed: ['01-01', '03-26', '03-29', '05-03', '05-31', '08-30', '12-27', '12-28'], short: ['12-24', '12-31'] });
    expect(year('london', 2028).closed).toEqual(['01-03', '04-14', '04-17', '05-01', '05-29', '08-28', '12-25', '12-26']);
    expect(year('london', 2029).closed).toEqual(['01-01', '03-30', '04-02', '05-07', '05-28', '08-27', '12-25', '12-26']);
  });

  // https://live.euronext.com/en/resources/trading-hours-holidays
  test('Lisbon', () => {
    expect(year('lisbon', 2026)).toEqual({ closed: ['01-01', '04-03', '04-06', '05-01', '12-25'], short: ['12-24', '12-31'] });
    expect(year('lisbon', 2027)).toEqual({ closed: ['01-01', '03-26', '03-29'], short: ['12-24', '12-31'] });
  });

  // https://www.cashmarket.deutsche-boerse.com/cash-en/trading/trading-calendar-and-trading-hours, and the short
  // day from https://live.deutsche-boerse.com/en/know-how/handeln/trading-hours-and-trading-calendar. So far that one
  // only says it for 2026.
  test('Frankfurt', () => {
    expect(year('frankfurt', 2026)).toEqual({ closed: ['01-01', '04-03', '04-06', '05-01', '12-24', '12-25', '12-31'], short: ['12-30'] });
    expect(year('frankfurt', 2027)).toEqual({ closed: ['01-01', '03-26', '03-29', '12-24', '12-31'], short: ['12-30'] });
    expect(year('frankfurt', 2028)).toEqual({ closed: ['04-14', '04-17', '05-01', '12-25', '12-26'], short: ['12-29'] });
  });

  // The law: https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv. The exchange also stays closed from the 31st of December to the 3rd of January.
  test('Tokyo', () => {
    expect(year('tokyo', 2026).closed).toEqual(['01-01', '01-02', '01-12', '02-11', '02-23', '03-20', '04-29', '05-04', '05-05', '05-06', '07-20', '08-11', '09-21', '09-22', '09-23', '10-12', '11-03', '11-23', '12-31']);
    expect(year('tokyo', 2027).closed).toEqual(['01-01', '01-11', '02-11', '02-23', '03-22', '04-29', '05-03', '05-04', '05-05', '07-19', '08-11', '09-20', '09-23', '10-11', '11-03', '11-23', '12-31']);
  });

  // https://www.1823.gov.hk/common/ical/en.json
  test('Hong Kong', () => {
    expect(year('hong-kong', 2026)).toEqual({ closed: ['01-01', '02-17', '02-18', '02-19', '04-03', '04-06', '04-07', '05-01', '05-25', '06-19', '07-01', '10-01', '10-19', '12-25'], short: ['02-16', '12-24', '12-31'] });
    expect(year('hong-kong', 2027)).toEqual({ closed: ['01-01', '02-08', '02-09', '03-26', '03-29', '04-05', '05-13', '06-09', '07-01', '09-16', '10-01', '10-08', '12-27'], short: ['02-05', '12-24', '12-31'] });
  });

  // https://www.asx.com.au/markets/market-resources/trading-hours-calendar/cash-market-trading-hours/trading-calendar
  test('Sydney', () => {
    expect(year('sydney', 2026)).toEqual({ closed: ['01-01', '01-26', '04-03', '04-06', '06-08', '12-25', '12-28'], short: ['12-24', '12-31'] });
    // Anzac Day is a Sunday, and they work on the Monday after it.
    expect(year('sydney', 2027)).toEqual({ closed: ['01-01', '01-26', '03-26', '03-29', '06-14', '12-27', '12-28'], short: ['12-24', '12-31'] });
  });
});

test('Easter', () => {
  for (const day of ['1961-04-02', '2000-04-23', '2024-03-31', '2026-04-05', '2027-03-28', '2038-04-25']) expect(easter(Number(day.slice(0, 4)))).toBe(day);
});

describe('whether somebody is there', () => {
  const at = (id: City, moment: string) => {
    const { open, until, lunch, special: why } = state(all[id], Date.parse(moment));
    return [open ? 'open' : lunch ? 'lunch' : 'closed', new Date(until).toISOString().slice(0, 16), ...(why ? [why.name] : [])];
  };

  test('on a normal day', () => {
    expect(at('new-york', '2026-12-23T14:29:59Z')).toEqual(['closed', '2026-12-23T14:30']);
    expect(at('new-york', '2026-12-23T14:30Z')).toEqual(['open', '2026-12-23T21:00']);
    expect(at('new-york', '2026-12-23T21:00Z')).toEqual(['closed', '2026-12-24T14:30']);
  });

  test('during lunch', () => {
    expect(at('tokyo', '2026-12-23T02:29Z')).toEqual(['open', '2026-12-23T02:30']);
    expect(at('tokyo', '2026-12-23T03:00Z')).toEqual(['lunch', '2026-12-23T03:30']);
    expect(at('hong-kong', '2026-12-23T04:59Z')).toEqual(['lunch', '2026-12-23T05:00']);
    expect(at('hong-kong', '2026-12-24T04:59Z')).toEqual(['closed', '2026-12-28T01:30', 'Christmas Eve']);
  });

  test('over Christmas', () => {
    expect(at('lisbon', '2026-12-24T13:04Z')).toEqual(['open', '2026-12-24T13:05', 'Christmas Eve']);
    expect(at('lisbon', '2026-12-24T13:05Z')).toEqual(['closed', '2026-12-28T08:00', 'Christmas Eve']);
    expect(at('frankfurt', '2026-12-23T16:30Z')).toEqual(['closed', '2026-12-28T08:00']);
    expect(at('london', '2026-12-25T10:00Z')).toEqual(['closed', '2026-12-29T08:00', 'Christmas Day']);
  });

  test('on the last day of the year in Frankfurt', () => {
    expect(at('frankfurt', '2026-12-30T12:59Z')).toEqual(['open', '2026-12-30T13:00', 'the last day before New Year']);
    // Three in the afternoon there.
    expect(at('frankfurt', '2026-12-30T14:00Z')).toEqual(['closed', '2027-01-04T08:00', 'the last day before New Year']);
    // The 30th and the 31st are a weekend.
    expect(at('frankfurt', '2028-12-29T14:00Z')).toEqual(['closed', '2029-01-02T08:00', 'the last day before New Year']);
  });

  test('on a weekend when the clocks change', () => {
    // On the 29th of March it is an hour later in Europe, and on the 8th it was in New York.
    expect(at('lisbon', '2026-03-27T16:30Z')).toEqual(['closed', '2026-03-30T07:00']);
    expect(at('new-york', '2026-03-06T21:00Z')).toEqual(['closed', '2026-03-09T13:30']);
    expect(at('sydney', '2026-04-02T05:00Z')).toEqual(['closed', '2026-04-07T00:00']);
  });

  test('after the last year anybody knows the moon for', () => {
    expect(state(all['hong-kong'], Date.parse('2027-06-01T03:00Z')).unsure).toBe(false);
    expect(state(all['hong-kong'], Date.parse('2028-06-01T03:00Z'))).toMatchObject({ open: true, unsure: true });
    expect(state(all.tokyo, Date.parse('2031-06-03T03:45Z')).unsure).toBe(false);
  });
});

test('nobody works on a weekend, and everybody on a Tuesday in November', () => {
  for (const e of EXCHANGES) {
    expect(sessions(e, '2026-12-19')).toEqual([]);
    expect(sessions(e, '2026-11-10').length).toBeGreaterThan(0);
  }
});

/** A moment in the time of the computer that runs this, wherever that is. */
const here = (day: string, time = '12:00') => +new Date(`${day}T${time}`);

describe('what there is to say', () => {
  test('about a moment', () => {
    const now = here('2026-12-23', '15:20');
    expect(when(here('2026-12-23', '21:00'), now)).toBe('21:00');
    expect(when(here('2026-12-24', '01:30'), now)).toBe('tomorrow, 01:30');
    expect(when(here('2026-12-29', '08:00'), now)).toBe('Tuesday, 08:00');
    // A week from now has the same name as today.
    expect(when(here('2026-12-30', '08:00'), now)).toBe('30 Dec, 08:00');
    // The night when the clocks change is shorter than others.
    expect(when(here('2027-03-29', '00:10'), here('2027-03-28', '00:05'))).toBe('tomorrow, 00:10');
  });

  test('about an exchange', () => {
    const now = here('2026-12-23');
    const it = { open: false, until: here('2026-12-23', '16:30'), lunch: false, unsure: false };
    expect(said({ ...it, open: true }, now)).toEqual(['Open', 'until 16:30']);
    expect(said({ ...it, open: true, special: { name: 'Christmas Eve', until: 750 } }, now)).toEqual(['Open', 'only until 16:30, because of Christmas Eve']);
    expect(said({ ...it, lunch: true }, now)).toEqual(['At lunch', 'until 16:30']);
    expect(said(it, now)).toEqual(['Closed', 'until 16:30']);
    expect(said({ ...it, special: { name: 'Christmas Day' } }, now)).toEqual(['Closed for Christmas Day', 'until 16:30']);
    expect(said({ ...it, unsure: true }, now)).toEqual(['Closed', 'until 16:30, unless that is a holiday']);
  });
});

test('knows when they work in a stretch of time', () => {
  const [from, to] = [moment('Europe/Lisbon', '2026-12-23', 9 * 60), moment('Europe/Lisbon', '2026-12-24', 9 * 60)];
  const lisbon = (id: City) => work(all[id], from, to).map((both) => both.map((t) => new Date(t).toISOString().slice(5, 16)));
  // One began before, and one goes on after. The short day of Christmas Eve is still to come.
  expect(lisbon('lisbon')).toEqual([['12-23T09:00', '12-23T16:30'], ['12-24T08:00', '12-24T09:00']]);
  expect(lisbon('new-york')).toEqual([['12-23T14:30', '12-23T21:00']]);
  // Two halves, with lunch between them.
  expect(lisbon('tokyo')).toEqual([['12-24T00:00', '12-24T02:30'], ['12-24T03:30', '12-24T06:30']]);
  // Nobody comes on the 24th in Frankfurt.
  expect(lisbon('frankfurt')).toEqual([['12-23T09:00', '12-23T16:30']]);
});
