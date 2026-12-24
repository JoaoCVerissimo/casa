import { readFileSync } from 'node:fs';
import { parse } from '../../src/finance/market/names';
import { asOf } from '../../src/lib/market';
import { missions, moment } from '../../src/planetarium/missions';
import { Course, type Paths } from '../../src/planetarium/live/courses';
import { binance, expect, test } from './kit';

/** Some things in the house are only known for so long. This says so a while before somebody could notice. */
const DAY = 86_400_000;
const text = (name: string) => readFileSync(new URL(`../../src/${name}`, import.meta.url), 'utf8');
const day = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

test.describe('Runs out soon', () => {
  test('The holidays in Hong Kong are known for the next weeks (if not: pnpm refresh)', () => {
    const { until } = (JSON.parse(text('finance/market/days.json')) as { hongKong: { until: number } }).hongKong;
    const end = Date.UTC(until + 1, 0, 1);
    expect((end - Date.now()) / DAY, `they are only known until the end of ${until}`).toBeGreaterThan(21);
  });

  test('The paths of all missions are known for the next weeks (if not: pnpm refresh)', () => {
    const { paths } = JSON.parse(text('planetarium/live/paths.json')) as Paths;
    const now = Date.now();
    const short = missions.flatMap((it) => {
      const path = paths[it.id];
      // Whoever has arrived somewhere stays there, and the table knows where that is.
      const settled = it.stays ?? it.beside;
      if (!path || (it.end && moment(it.end) < now) || (settled && it.there && moment(it.there) < now + 21 * DAY)) return [];
      const { till } = new Course(path, 1);
      return till < now + 21 * DAY ? [`${it.name}, only until ${day(till)}`] : [];
    });
    expect(short, 'these are not').toEqual([]);
  });

  test('The numbers from GitHub are from this year (if not: pnpm refresh)', () => {
    expect((Date.now() - Date.parse(asOf)) / DAY, `they are from ${day(Date.parse(asOf))}`).toBeLessThan(200);
  });

  test('Everything with a live price is still traded (if not: pnpm refresh)', async ({ request }) => {
    await binance(request);
    const { symbols } = (await (await request.get('https://fapi.binance.com/fapi/v1/exchangeInfo', { timeout: 40_000 })).json()) as { symbols: { symbol: string; status: string }[] };
    const on = new Set(symbols.filter((s) => s.status === 'TRADING').map((s) => s.symbol));
    const ours = parse(text('finance/market/names.txt')).filter((it) => it.live);
    expect(ours.filter((it) => !on.has(it.live!)).map((it) => `${it.name} (${it.live})`), 'these are not').toEqual([]);
  });
});
