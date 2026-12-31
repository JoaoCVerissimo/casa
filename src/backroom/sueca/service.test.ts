import { beforeEach, describe, expect, it } from 'vitest';
import sueca from '../../../api/sueca';
import { dice } from '../../lib/dice';
import { DAY, memory, type Line } from '../../server/line';
import { TABLES, type Dealer } from '../table/server';
import { PAUSE, THINK } from './game';
import { legal, PACK, standing } from './round';
import { answer, deal, dealer, isAsk } from './service';
import type { Ask, State } from './wire';

const [ANA, RUI, EVA, TOM] = ['a', 'b', 'c', 'd'].map((c) => c.repeat(32)) as [string, string, string, string];
let now = 0;
let line: Line;
let house: Dealer;
/** Everything that has ever been sent to somebody. */
let sent: { key: string; it: State }[] = [];
/** What everybody had in the beginning, as the server knows it. */
let pack: number[] = [];

beforeEach(() => {
  now = Date.UTC(2026, 11, 31, 21);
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
/** Whoever it is up to plays the first card they may. */
async function go(table: string, keys: Record<number, string>): Promise<State> {
  const { turn, tricks } = standing(await ask({ do: 'look', table, key: TOM }));
  const key = keys[turn]!;
  const mine = await ask({ do: 'look', table, key });
  const led = mine.plays.length % 4 ? tricks.at(-1)!.cards[0] : undefined;
  return ask({ do: 'play', table, key, round: mine.round, step: mine.plays.length, card: legal(mine.hand, led)[0]! });
}

describe('a table', () => {
  it('has room for four, and whoever opens it has the first chair', async () => {
    const it = await ask({ do: 'open', key: ANA, name: 'Ana' });
    expect(it).toMatchObject({ me: 0, phase: 'before', version: 1, trump: -1, hand: [], chairs: [{ name: 'Ana', away: false }, null, null, null] });
    expect((await ask({ do: 'sit', table: it.table, key: RUI, name: 'Rui' })).me).toBe(2);
    expect((await ask({ do: 'sit', table: it.table, key: EVA, name: 'Eva', seat: 3 })).me).toBe(3);
  });

  it('plays a whole round with two of them, and never sends anybody a card that they may not see', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    await ask({ do: 'sit', table, key: RUI, name: 'Rui' });
    await ask({ do: 'begin', table, key: RUI });
    const hands = [0, 1, 2, 3].map((i) => pack.slice(i * 10, i * 10 + 10));
    while ((await ask({ do: 'look', table, key: TOM })).phase === 'play') {
      now += 20_000;
      await go(table, { 0: ANA, 2: RUI });
    }
    const seat = { [ANA]: 0, [RUI]: 2 };
    let many = 0;
    for (const { key, it } of sent) {
      if (it.phase === 'before') continue;
      const mine = seat[key];
      // Everything in there that is a card: their own, the played ones, and the one everybody has seen.
      expect(it.hand).toEqual(mine === undefined ? [] : hands[mine]!.filter((c) => !it.plays.includes(c)));
      expect(it.trump).toBe(hands[it.dealer]![9]);
      expect(Object.keys(it).sort()).toEqual(['bound', 'chairs', 'dealer', 'extra', 'hand', 'left', 'matches', 'me', 'news', 'phase', 'plays', 'round', 'score', 'table', 'trump', 'version', 'won']);
      // Nobody gets to know what somebody else recognises them by, either.
      expect(JSON.stringify(it)).not.toMatch(/[0-9a-f]{32}/);
      many++;
    }
    expect(many).toBeGreaterThan(40);
    const over = await ask({ do: 'look', table, key: EVA });
    expect(over.plays).toHaveLength(40);
    now += over.left;
    expect(over.left).toBeGreaterThan(PAUSE);
    expect(await ask({ do: 'look', table, key: EVA })).toMatchObject({ phase: 'play', round: 2, dealer: 1 });
  });

  it('goes on without somebody who has fallen asleep, as soon as anybody asks', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    await ask({ do: 'sit', table, key: RUI, name: 'Rui' });
    const { left } = await ask({ do: 'begin', table, key: ANA });
    expect(left).toBeGreaterThan(THINK);
    now += left + 60_000;
    const it = await ask({ do: 'look', table, key: ANA });
    expect(it.chairs[2]).toEqual({ name: 'Rui', away: true });
    expect(standing(it).turn).toBe(0);
    expect((await ask({ do: 'back', table, key: RUI })).chairs[2]).toMatchObject({ away: false });
  });

  it('counts a card once, even if it arrives twice', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    const { round, plays, hand } = await ask({ do: 'begin', table, key: ANA });
    const card = legal(hand, plays[0])[0]!;
    const it = { do: 'play', table, key: ANA, round, step: plays.length, card } as const;
    const all = await Promise.all([ask(it), ask(it), ask({ do: 'sit', table, key: RUI, name: 'Rui' })]);
    const last = await ask({ do: 'look', table, key: ANA });
    expect(last.hand).toHaveLength(9);
    expect(last.plays.slice(0, 4)).toEqual([...plays, card]);
    expect(last.chairs[2]).toMatchObject({ name: 'Rui' });
    expect(Math.max(...all.map((it) => it.version))).toBeLessThanOrEqual(last.version);
  });

  it('is cleared away after a day, and there are only so many of them', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    now += (DAY + 1) * 1000;
    expect(await deal({ do: 'look', table, key: ANA }, line, house)).toEqual({ why: 'gone' });
    for (let i = 0; i < TABLES; i++) await ask({ do: 'open', key: ANA, name: 'Ana' });
    expect(await deal({ do: 'open', key: ANA, name: 'Ana' }, line, house)).toEqual({ why: 'full' });
  });

  it('does not write down any key, and little enough that it can be asked for all evening', async () => {
    const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
    await ask({ do: 'begin', table, key: ANA });
    for (let i = 0; i < 9; i++) await go(table, { 0: ANA });
    const [all] = await line(['HGETALL', `sueca:${table}`]);
    const text = JSON.stringify(all);
    expect(text).not.toContain(ANA);
    expect((all as string[]).length / 2).toBeLessThanOrEqual(2);
    expect(text.length).toBeLessThan(3000);
  });
});

it('has a pack in which any card can be the last one', () => {
  const last = new Set<number>();
  for (let i = 0; i < 2000; i++) {
    const all = dealer.shuffle();
    expect(new Set(all).size).toBe(40);
    last.add(all.at(-1)!);
  }
  expect(last.size).toBe(40);
});

describe('the door to it', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) => new Request('https://house.example/api/sueca/', { method: 'POST', body: JSON.stringify(body), headers });
  const at = { table: 'k7mp2x', key: ANA };
  const play = { do: 'play', ...at, round: 1, step: 3, card: 0 };

  it('takes nothing that makes no sense', async () => {
    for (const it of [{}, { ...at, do: 'buy' }, { ...at, do: 'sit' }, { ...at, do: 'sit', name: 'Ana', seat: 4 }, { ...at, do: 'sit', name: 'Ana', seat: '1' }, { ...at, do: 'sit', name: 'Ana', seat: -1 },
      { ...play, card: 7 }, { ...play, card: '0' }, { ...play, step: 0.5 }, { ...play, round: -1 }, { ...play, table: '../abc' }, { do: 'play', ...at }])
      expect((await answer(post(it), line)).status, JSON.stringify(it)).toBe(400);
    for (const it of [play, { ...at, do: 'look' }, { ...at, do: 'sit', name: 'Ana' }, { ...at, do: 'sit', name: 'Ana', seat: 3 }]) expect(isAsk(it), JSON.stringify(it)).toBe(true);
  });
  it('only opens for pages of this house, and says so as long as there is no database', async () => {
    const good = { do: 'open', key: ANA, name: 'Ana' };
    expect((await answer(post(good, { 'sec-fetch-site': 'cross-site' }), line)).status).toBe(403);
    expect((await answer(post(good, { 'sec-fetch-site': 'same-origin' }), line)).status).toBe(200);
    expect(await (await sueca.fetch(post(good))).json()).toEqual({ why: 'closed' });
  });
});
