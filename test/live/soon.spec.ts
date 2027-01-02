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

  // Only Binance knows which contracts have ended, and it does not talk to GitHub's computers, see the last one below.
  // So this one goes by how long ago somebody has looked.
  test('The names of everything with a price are from the last three months (if not: pnpm refresh)', () => {
    const { asked } = JSON.parse(text('finance/market/days.json')) as { asked: string };
    expect((Date.now() - Date.parse(asked)) / DAY, `they are from ${day(Date.parse(asked))}`).toBeLessThan(92);
  });

  // Nobody can draw a path that has not been worked out yet. But once JPL has done that, it belongs on the table.
  test('The paths of all missions go as far as JPL knows them (if not: pnpm refresh)', async ({ request }) => {
    const { paths } = JSON.parse(text('planetarium/live/paths.json')) as Paths;
    const called = new Map([...text('../scripts/refresh-space.mjs').matchAll(/^ {2}'?([\w-]+)'?: \{ is: '(-\d+)'/gm)].map(([, id, is]) => [id, is]));
    const now = Date.now();
    const longer: string[] = [];
    for (const it of missions) {
      const path = paths[it.id];
      // Whoever has arrived somewhere stays there, and the table knows where that is.
      const settled = it.stays ?? it.beside;
      if (!path || (it.end && moment(it.end) < now) || (settled && it.there && moment(it.there) < now + 21 * DAY)) continue;
      const { till } = new Course(path, 1);
      if (till > now + 21 * DAY) continue;
      const is = called.get(it.id);
      expect(is, `the refresh script should know ${it.name}`).toBeTruthy();
      const at = (days: number) => `'${new Date(till + days * DAY).toISOString().slice(0, 16).replace('T', ' ')}'`;
      const answer = await request.get('https://ssd.jpl.nasa.gov/api/horizons.api', { timeout: 40_000, params: { format: 'json', COMMAND: `'${is}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'VECTORS', CENTER: "'500@10'", START_TIME: at(1), STOP_TIME: at(3), STEP_SIZE: "'1d'" } });
      test.skip(!answer.ok(), `JPL says ${answer.status()}`);
      const { result = '', error = '' } = (await answer.json()) as { result?: string; error?: string };
      if (result.includes('$$SOE')) longer.push(`${it.name}, after ${day(till)}`);
      else expect(`${result}${error}`, `JPL should say how far it knows ${it.name}`).toContain('No ephemeris for target');
    }
    expect(longer, 'JPL knows more about these by now').toEqual([]);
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
