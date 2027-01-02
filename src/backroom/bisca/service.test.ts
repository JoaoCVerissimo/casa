import { beforeEach, describe, expect, it } from 'vitest';
import bisca from '../../../api/bisca';
import { dice } from '../../lib/dice';
import { DAY, memory, type Line } from '../../server/line';
import { PACK } from '../sueca/round';
import type { Dealer } from '../table/server';
import { THINK } from './game';
import { gets, standing, winners } from './round';
import { answer, deal, dealer, isAsk } from './service';
import type { Ask, State } from './wire';

const [ANA, RUI, TOM] = ['a', 'b', 'd'].map((c) => c.repeat(32)) as [string, string, string];
let now = 0;
let line: Line;
let house: Dealer;
/** Everything that has ever been sent to somebody. */
let sent: { key: string; it: State }[] = [];
/** The pack, as the server knows it. */
let pack: number[] = [];

beforeEach(() => {
  now = Date.UTC(2027, 0, 1, 21);
  line = memory(() => now);
  const random = dice(7);
  house = { ...dealer, now: () => now, shuffle: () => (pack = [...PACK].map((c) => ({ c, at: random() })).sort((a, b) => a.at - b.at).map(({ c }) => c)) };
  sent = [];
});
async function ask(it: Ask): Promise<State> {
  const got = await deal(it, line, house);
  if ('why' in got) throw new Error(got.why);
  sent.push({ key: it.key, it: got });
  return got;
}
const handOf = (s: State) => s.got.filter((c) => !s.plays.includes(c));
/** Whoever it is up to plays the last card they have. */
async function go(table: string, keys: readonly string[]): Promise<State> {
  const key = keys[standing(await ask({ do: 'look', table, key: TOM })).turn]!;
  const mine = await ask({ do: 'look', table, key });
  return ask({ do: 'play', table, key, round: mine.round, step: mine.plays.length, card: handOf(mine).at(-1)! });
}

describe('a table', () => {
  it('plays a whole round with two of them, and never sends anybody a card that they may not see', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    expect((await ask({ do: 'sit', table, key: RUI, name: 'Rui' })).me).toBe(1);
    await ask({ do: 'begin', table, key: RUI });
    while ((await ask({ do: 'look', table, key: TOM })).phase === 'play') {
      now += 9000;
      await go(table, [ANA, RUI]);
      // Both of them ask after every card, and so does somebody who only watches.
      for (const key of [ANA, RUI, TOM]) await ask({ do: 'look', table, key });
    }
    let many = 0;
    for (const { key, it } of sent) {
      if (it.phase === 'before') continue;
      const seat = [ANA, RUI].indexOf(key);
      // Everything in there that is a card: what they have drawn so far and nothing beyond that, the played ones, and the one everybody has seen.
      expect(it.got).toEqual(seat < 0 ? [] : gets(it.dealer, winners(it), seat).map((i) => pack[i]));
      expect(it.trump).toBe(pack[6]);
      expect(Object.keys(it).sort()).toEqual(['bound', 'chairs', 'dealer', 'got', 'left', 'matches', 'me', 'news', 'phase', 'plays', 'round', 'score', 'table', 'trump', 'version', 'won']);
      expect(JSON.stringify(it)).not.toMatch(/[0-9a-f]{32}/);
      many++;
    }
    expect(many).toBeGreaterThan(100);
    const over = await ask({ do: 'look', table, key: TOM });
    expect(over.plays).toHaveLength(40);
    now += over.left;
    expect(await ask({ do: 'look', table, key: TOM })).toMatchObject({ phase: 'play', round: 2, dealer: 1 });
  });

  it('goes on without somebody who has fallen asleep, as soon as anybody asks', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    await ask({ do: 'sit', table, key: RUI, name: 'Rui' });
    const { left } = await ask({ do: 'begin', table, key: ANA });
    expect(left).toBeGreaterThan(THINK);
    now += left + 60_000;
    const it = await ask({ do: 'look', table, key: ANA });
    expect(it.chairs[1]).toEqual({ name: 'Rui', away: true });
    expect(standing(it).turn).toBe(0);
    expect((await ask({ do: 'back', table, key: RUI })).chairs[1]).toMatchObject({ away: false });
  });

  it('counts a card once, even if it arrives twice', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    const s = await ask({ do: 'begin', table, key: ANA });
    const it = { do: 'play', table, key: ANA, round: s.round, step: s.plays.length, card: handOf(s)[0]! } as const;
    await Promise.all([ask(it), ask(it), ask({ do: 'sit', table, key: RUI, name: 'Rui' })]);
    const last = await ask({ do: 'look', table, key: ANA });
    expect(last.plays.filter((c) => c === it.card)).toHaveLength(1);
    expect(handOf(last)).toHaveLength(3);
    expect(last.chairs[1]).toMatchObject({ name: 'Rui' });
  });

  it('is cleared away after a day, and does not write down any key', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    await ask({ do: 'begin', table, key: ANA });
    for (let i = 0; i < 19; i++) await go(table, [ANA]);
    const [all] = await line(['HGETALL', `bisca:${table}`]);
    expect(JSON.stringify(all)).not.toContain(ANA);
    expect((all as string[]).length / 2).toBeLessThanOrEqual(2);
    expect(JSON.stringify(all).length).toBeLessThan(3000);
    now += (DAY + 1) * 1000;
    expect(await deal({ do: 'look', table, key: ANA }, line, house)).toEqual({ why: 'gone' });
  });
});

describe('the door to it', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) => new Request('https://house.example/api/bisca/', { method: 'POST', body: JSON.stringify(body), headers });
  const at = { table: 'k7mp2x', key: ANA };
  const play = { do: 'play', ...at, round: 1, step: 3, card: 0 };

  it('takes nothing that makes no sense', async () => {
    for (const it of [{}, { ...at, do: 'buy' }, { ...at, do: 'sit' }, { ...at, do: 'sit', name: 'Ana', seat: 2 }, { ...at, do: 'sit', name: 'Ana', seat: '1' }, { ...at, do: 'sit', name: 'Ana', seat: -1 },
      { ...play, card: 7 }, { ...play, card: '0' }, { ...play, step: 0.5 }, { ...play, round: -1 }, { ...play, table: '../abc' }, { do: 'play', ...at }])
      expect((await answer(post(it), line)).status, JSON.stringify(it)).toBe(400);
    for (const it of [play, { ...at, do: 'look' }, { ...at, do: 'sit', name: 'Ana' }, { ...at, do: 'sit', name: 'Ana', seat: 1 }]) expect(isAsk(it), JSON.stringify(it)).toBe(true);
  });
  it('only opens for pages of this house, and says so as long as there is no database', async () => {
    const good = { do: 'open', key: ANA, name: 'Ana' };
    expect((await answer(post(good, { 'sec-fetch-site': 'cross-site' }), line)).status).toBe(403);
    expect((await answer(post(good, { 'sec-fetch-site': 'same-origin' }), line)).status).toBe(200);
    expect(await (await bisca.fetch(post(good))).json()).toEqual({ why: 'closed' });
  });
});
