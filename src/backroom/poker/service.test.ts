import { beforeEach, describe, expect, it, vi } from 'vitest';
import poker from '../../../api/poker';
import { pack } from '../../../test/poker';
import { DAY, memory, type Line } from '../../server/line';
import { TABLES, type Dealer } from '../table/server';
import { CODE, coded, named, NAME, spelled } from '../table/wire';
import { PAUSE, THINK } from './game';
import { answer, deal, dealer, isAsk } from './service';
import type { Ask, State } from './wire';

const [ANA, RUI, EVA, TOM] = ['a', 'b', 'c', 'd'].map((c) => c.repeat(32)) as [string, string, string, string];
let now = 0;
let line: Line;
let house: Dealer;
/** Everything that has ever been sent to somebody. */
let sent: { key: string; it: State }[] = [];

beforeEach(() => {
  now = Date.UTC(2026, 11, 30, 21);
  line = memory(() => now);
  // Ana, Rui and Eva sit in that order, and Rui gets the first card.
  house = { ...dealer, now: () => now, shuffle: pack('Ks 2h Ah Kd 7c Ad 9s 8s 3d 4c 5h') };
  sent = [];
});
async function ask(it: Ask): Promise<State> {
  const got = await deal(it, line, house);
  if ('why' in got) throw new Error(got.why);
  sent.push({ key: it.key, it: got });
  return got;
}
const act = async (table: string, key: string, move: 'fold' | 'check' | 'call' | 'raise', to = 0) => ask({ do: 'act', table, key, step: (await ask({ do: 'look', table, key })).step, move, to });
/** A table with three of them, in the middle of the first hand. */
async function three(): Promise<string> {
  const { table } = await ask({ do: 'open', key: ANA, name: 'Ana' });
  await ask({ do: 'sit', table, key: RUI, name: 'Rui' });
  await ask({ do: 'sit', table, key: EVA, name: 'Eva' });
  await ask({ do: 'begin', table, key: RUI });
  return table;
}

describe('a table', () => {
  it('has a code that is easy to read out loud, and everybody who knows it can come', async () => {
    const it = await ask({ do: 'open', key: ANA, name: 'Ana' });
    expect(it.table).toMatch(CODE);
    expect(it).toMatchObject({ me: 0, phase: 'before', version: 1, chairs: [{ name: 'Ana', chips: 1000 }, null, null, null, null, null] });
    expect(coded(` ${spelled(it.table).toUpperCase()} `)).toBe(it.table);
    const eva = await ask({ do: 'look', table: it.table, key: EVA });
    expect(eva.me).toBe(-1);
    expect((await ask({ do: 'sit', table: it.table, key: EVA, name: 'Eva' })).me).toBe(1);
    // Asking twice does not make two of her.
    expect((await ask({ do: 'sit', table: it.table, key: EVA, name: 'Eva' })).chairs.filter(Boolean)).toHaveLength(2);
  });

  it('plays a whole hand, and everybody gets to know the same about it', async () => {
    const table = await three();
    const [ana, rui, eva] = await Promise.all([ANA, RUI, EVA].map((key) => ask({ do: 'look', table, key }))) as [State, State, State];
    expect([ana.turn, ana.pot, ana.left]).toEqual([0, 15, THINK]);
    expect([ana.may, rui.may, eva.may]).toEqual([{ owes: 10, raise: [20, 1000] }, null, null]);
    await act(table, ANA, 'raise', 40);
    await act(table, RUI, 'call');
    await act(table, EVA, 'fold');
    for (let i = 0; i < 3; i++) for (const key of [RUI, ANA]) await act(table, key, 'check');
    const over = await ask({ do: 'look', table, key: TOM });
    expect(over).toMatchObject({ phase: 'over', pot: 90, won: [{ seat: 0, chips: 90 }], left: PAUSE });
    expect(over.chairs.map((c) => c?.cards.length)).toEqual([2, 2, 0, undefined, undefined, undefined]);
    now += PAUSE;
    expect(await ask({ do: 'look', table, key: TOM })).toMatchObject({ phase: 'play', hand: 2 });
  });

  it('never sends anybody a card that they may not see', async () => {
    const table = await three();
    await act(table, ANA, 'raise', 40);
    await act(table, RUI, 'call');
    await act(table, EVA, 'fold');
    await act(table, RUI, 'check');
    await act(table, ANA, 'raise', 100);
    await act(table, RUI, 'fold');
    for (const key of [ANA, RUI, EVA, TOM]) await ask({ do: 'look', table, key });
    const who = [ANA, RUI, EVA, TOM];
    for (const { key, it } of sent) {
      expect(it).not.toHaveProperty('deck');
      it.chairs.forEach((c, i) => c && who[i] !== key && expect(c.cards, `${c.name}, seen by ${key[0]}`).toEqual([]));
      expect(it.won.flatMap((w) => w.cards)).toEqual([]);
      // Nobody gets to know what somebody else recognises them by, either.
      expect(JSON.stringify(it)).not.toMatch(/[0-9a-f]{32}/);
    }
  });

  it('goes on without somebody who has fallen asleep, as soon as anybody asks', async () => {
    const table = await three();
    now += 10 * 60_000;
    const it = await ask({ do: 'look', table, key: TOM });
    // Ana was too late, and Rui is thinking since now.
    expect(it).toMatchObject({ turn: 1, left: THINK });
    expect(it.chairs[0]).toMatchObject({ away: true, folded: true });
    expect((await ask({ do: 'back', table, key: ANA })).chairs[0]).toMatchObject({ away: false });
  });

  it('counts only one of two answers that come at the same moment', async () => {
    const table = await three();
    const { step } = await ask({ do: 'look', table, key: ANA });
    // Somebody has pressed the key twice, and somebody else sits down meanwhile.
    const all = await Promise.all([
      ask({ do: 'act', table, key: ANA, step, move: 'raise', to: 50 }), ask({ do: 'act', table, key: ANA, step, move: 'raise', to: 50 }),
      ask({ do: 'sit', table, key: TOM, name: 'Tom' }), ask({ do: 'look', table, key: RUI }),
    ]);
    const last = await ask({ do: 'look', table, key: RUI });
    expect(last).toMatchObject({ turn: 1, may: { owes: 45 } });
    expect(last.chairs[0]).toMatchObject({ chips: 950, bet: 50 });
    expect(last.chairs[3]).toMatchObject({ name: 'Tom', plays: false });
    expect(Math.max(...all.map((it) => it.version))).toBeLessThanOrEqual(last.version);
  });

  it('does not lose anything when somebody writes so late that their number has gone away already', async () => {
    const table = await three();
    let held: (() => void) | null = null;
    // Tom's answer gets stuck between reading and writing, while the others go on.
    const slow: Line = async (...commands) => {
      if (commands[0]![0] === 'HSETNX' && !held) await new Promise<void>((go) => (held = go));
      return line(...commands);
    };
    const tom = deal({ do: 'sit', table, key: TOM, name: 'Tom' }, slow, house);
    await vi.waitFor(() => expect(held).not.toBeNull());
    await act(table, ANA, 'raise', 40);
    await act(table, RUI, 'call');
    await act(table, EVA, 'call');
    held!();
    expect(await tom).toMatchObject({ me: 3, board: { length: 3 } });
    const it = await ask({ do: 'look', table, key: ANA });
    expect(it.chairs.map((c) => c?.name)).toEqual(['Ana', 'Rui', 'Eva', 'Tom', undefined, undefined]);
    expect(it.pot).toBe(120);
  });

  it('is cleared away when nobody has touched it for a day, and there are only so many of them', async () => {
    const table = await three();
    now += (DAY + 1) * 1000;
    expect(await deal({ do: 'look', table, key: ANA }, line, house)).toEqual({ why: 'gone' });
    for (let i = 0; i < TABLES; i++) await ask({ do: 'open', key: ANA, name: 'Ana' });
    expect(await deal({ do: 'open', key: ANA, name: 'Ana' }, line, house)).toEqual({ why: 'full' });
  });

  it('never ends up on top of another one with the same code', async () => {
    const codes = ['aaaaaa', 'aaaaaa', 'bbbbbb'];
    house = { ...house, code: () => codes.shift()! };
    const first = await ask({ do: 'open', key: ANA, name: 'Ana' });
    for (const [key, name] of [[RUI, 'Rui'], [EVA, 'Eva'], [TOM, 'Tom']] as const) await ask({ do: 'sit', table: first.table, key, name });
    expect((await ask({ do: 'open', key: RUI, name: 'Rui' })).table).toBe('bbbbbb');
    expect((await ask({ do: 'look', table: 'aaaaaa', key: ANA })).chairs.filter(Boolean)).toHaveLength(4);
  });

  it('does not write down any key, and little enough that it can be asked for all evening', async () => {
    const table = await three();
    for (const key of [ANA, RUI, EVA]) await act(table, key, 'call').catch(() => null);
    const [all] = await line(['HGETALL', `poker:${table}`]);
    const text = JSON.stringify(all);
    for (const key of [ANA, RUI, EVA]) expect(text).not.toContain(key);
    expect((all as string[]).length / 2).toBeLessThanOrEqual(2);
    expect(text.length).toBeLessThan(6000);
  });
});

describe('the pack', () => {
  it('has every card once, and any of them can be on top', () => {
    const tops = new Map<number, number>();
    for (let i = 0; i < 5200; i++) {
      const all = dealer.shuffle();
      expect(new Set(all).size).toBe(52);
      tops.set(all[0]!, (tops.get(all[0]!) ?? 0) + 1);
    }
    // About a hundred times each. That any of them is this far off happens once in a million years.
    expect(tops.size).toBe(52);
    for (const many of tops.values()) expect(Math.abs(many - 100)).toBeLessThan(75);
  });
});

describe('the door to it', () => {
  const post = (body: unknown, headers: Record<string, string> = {}) => new Request('https://house.example/api/poker/', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers });
  const good: Ask = { do: 'open', key: ANA, name: 'Ana' };
  const table = 'k7mp2x';

  it('answers pages of this house, and nobody else', async () => {
    expect((await answer(post(good, { 'sec-fetch-site': 'same-origin' }), line)).status).toBe(200);
    for (const from of ['cross-site', 'same-site', 'none']) expect((await answer(post(good, { 'sec-fetch-site': from }), line)).status, from).toBe(403);
  });

  it('takes nothing that makes no sense', async () => {
    const look = { do: 'look', table, key: ANA };
    for (const it of ['', '[]', {}, { ...good, key: 'x' }, { ...good, name: '' }, { ...good, name: ' Ana' }, { ...good, name: '<b>Ana</b>' }, { ...good, name: 'a'.repeat(15) }, { ...look, table: 'K7MP2X' }, { ...look, table: '../abc' }, { ...look, do: 'toString' },
      { do: 'act', table, key: ANA, step: 1, move: 'win', to: 0 }, { do: 'act', table, key: ANA, step: 0.5, move: 'call', to: 0 }, { do: 'act', table, key: ANA, step: 1, move: 'raise', to: '50' }, { do: 'act', table, key: ANA, step: 1, move: 'raise' }, { do: 'sit', table, key: ANA }])
      expect((await answer(post(it), line)).status, JSON.stringify(it)).toBe(400);
    expect(isAsk(look)).toBe(true);
    expect(isAsk({ do: 'act', table, key: ANA, step: 1, move: 'raise', to: 50 })).toBe(true);
  });

  it('knows a name when it sees one', () => {
    for (const name of ['Ana', 'João', 'D’Artagnan', 'Mary-Ann 2', '小林', 'Ω']) expect(NAME.test(named(name)), name).toBe(true);
    for (const name of ['', '-', '😀', 'a\nb', '<i>']) expect(NAME.test(name), name).toBe(false);
    expect(named('  Ana   Rita ')).toBe('Ana Rita');
  });

  it('says that it is closed as long as there is no database, or that does not answer', async () => {
    expect(await (await poker.fetch(post(good))).json()).toEqual({ why: 'closed' });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await (await answer(post(good), () => Promise.reject(new Error('nobody there')))).json()).toEqual({ why: 'closed' });
    expect(JSON.stringify(quiet.mock.calls)).not.toContain(ANA);
    quiet.mockRestore();
  });
});
