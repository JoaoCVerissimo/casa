import { beforeEach, describe, expect, it, vi } from 'vitest';
import table from '../../../api/table.ts';
import { whole } from '../../../test/pool.ts';
import { replayed } from '../pool/eight.ts';
import { referees } from './referee.ts';
import { answer, deal, isAsk, TABLES } from './service.ts';
import { memory, upstash, WEEK, type Store } from './store.ts';
import { TABLE, type Ask, type Reply, type State } from './wire.ts';

const [ANA, RUI, EVA] = ['a', 'b', 'c'].map((c) => c.repeat(32)) as [string, string, string];
/** Mated after four moves. Nobody can lose any faster. */
const FOOL = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];

let now = 0;
let store: Store;
beforeEach(() => {
  now = Date.UTC(2026, 11, 26, 12);
  store = memory(() => now);
});

const fine = (it: Reply): State => {
  if ('why' in it) throw new Error(it.why);
  return it;
};
const ask = async (it: Ask) => fine(await deal(it, store));
const open = async () => (await ask({ do: 'open', game: 'chess', seat: 1, key: ANA })).table;
/** A table with somebody on either side. */
async function two(): Promise<string> {
  const table = await open();
  await ask({ do: 'sit', table, key: RUI });
  return table;
}
async function play(table: string, moves: string[]): Promise<State> {
  let last!: State;
  for (const [i, move] of moves.entries()) last = await ask({ do: 'play', table, key: i % 2 ? RUI : ANA, n: i, move });
  return last;
}

describe('a table for two', () => {
  it('has a name nobody can guess, and a chair for somebody else', async () => {
    const it = await ask({ do: 'open', game: 'chess', seat: -1, key: ANA });
    expect(it).toEqual({ table: expect.stringMatching(TABLE) as string, game: 'chess', moves: [], seat: -1, free: 1, stopped: 0, next: '' });
    expect(new Set(await Promise.all(Array.from({ length: 50 }, open))).size).toBe(50);
  });

  it('gives the second chair to whoever comes first, and lets everybody else watch', async () => {
    const table = await open();
    expect(await ask({ do: 'look', table, key: RUI })).toMatchObject({ seat: 0, free: -1 });
    expect(await ask({ do: 'sit', table, key: RUI })).toMatchObject({ seat: -1, free: 0 });
    expect(await ask({ do: 'sit', table, key: EVA })).toMatchObject({ seat: 0, free: 0 });
    // Whoever sits there already does not get another one.
    expect(await ask({ do: 'sit', table, key: ANA })).toMatchObject({ seat: 1 });
  });

  it('has room for one of two people who sit down at the same moment', async () => {
    const table = await open();
    const seats = (await Promise.all([RUI, EVA].map((key) => ask({ do: 'sit', table, key })))).map((it) => it.seat);
    expect(seats.sort()).toEqual([-1, 0]);
  });

  it('only takes a move from whose turn it is, and only one that is allowed', async () => {
    const table = await two();
    const tries: [string, number, string][] = [[RUI, 0, 'e7e5'], [EVA, 0, 'e2e4'], [ANA, 0, 'e2e5'], [ANA, 1, 'e2e4'], [ANA, 0, 'nonsense']];
    for (const [key, n, move] of tries) expect(await ask({ do: 'play', table, key, n, move }), `${move} as number ${n}`).toMatchObject({ moves: [] });
    expect(await ask({ do: 'play', table, key: ANA, n: 0, move: 'e2e4' })).toMatchObject({ moves: ['e2e4'] });
    expect(await ask({ do: 'look', table, key: RUI })).toMatchObject({ moves: ['e2e4'], seat: -1 });
  });

  it('takes a move once, however often somebody sends it', async () => {
    const table = await two();
    for (let i = 0; i < 3; i++) expect((await ask({ do: 'play', table, key: ANA, n: 0, move: 'e2e4' })).moves).toEqual(['e2e4']);
    // The same person in two windows: the first one counts.
    await ask({ do: 'play', table, key: RUI, n: 1, move: 'e7e5' });
    const both = await Promise.all(['g1f3', 'b1c3'].map((move) => ask({ do: 'play', table, key: ANA, n: 2, move })));
    expect(both[0]!.moves).toEqual(both[1]!.moves);
    expect(both[0]!.moves).toHaveLength(3);
  });

  it('is over when somebody is mated, or gives up', async () => {
    const mated = await two();
    expect((await play(mated, FOOL)).moves).toEqual(FOOL);
    expect((await ask({ do: 'play', table: mated, key: ANA, n: 4, move: 'a2a3' })).moves).toHaveLength(4);
    expect((await ask({ do: 'stop', table: mated, key: ANA })).stopped).toBe(0);

    const left = await two();
    await play(left, ['e2e4']);
    expect((await ask({ do: 'stop', table: left, key: EVA })).stopped).toBe(0);
    expect((await ask({ do: 'stop', table: left, key: RUI })).stopped).toBe(-1);
    expect((await ask({ do: 'stop', table: left, key: ANA })).stopped).toBe(-1);
    expect((await ask({ do: 'play', table: left, key: RUI, n: 1, move: 'e7e5' })).moves).toEqual(['e2e4']);
  });

  it('is followed by another one with the sides changed, once it is over', async () => {
    const table = await two();
    expect((await ask({ do: 'again', table, key: ANA })).next).toBe('');
    await play(table, FOOL);
    expect((await ask({ do: 'again', table, key: EVA })).next).toBe('');
    // Both of them want to at the same moment, and still end up at the same table.
    const [a, b] = await Promise.all([ANA, RUI].map((key) => ask({ do: 'again', table, key })));
    expect(a!.next).toMatch(TABLE);
    expect(b!.next).toBe(a!.next);
    expect(await ask({ do: 'look', table: a!.next, key: ANA })).toMatchObject({ seat: -1, moves: [], free: 0 });
    expect(await ask({ do: 'look', table: a!.next, key: RUI })).toMatchObject({ seat: 1 });
  });

  it('gets cleared away a week after somebody has last touched it', async () => {
    const table = await two();
    now += WEEK * 1000 - 1;
    await play(table, ['e2e4']);
    now += WEEK * 1000 - 1;
    expect((await ask({ do: 'look', table, key: ANA })).moves).toEqual(['e2e4']);
    now += 1;
    expect(await deal({ do: 'look', table, key: ANA }, store)).toEqual({ why: 'gone' });
  });

  it('never has more moves on it than anybody needs', async () => {
    const table = await two();
    const there = { ...(await store.read(table)) };
    // Knights that go back and forth would have ended long before that. This is only about how much there is to keep.
    const { most } = referees.chess;
    for (let i = 0; i < most; i++) there[`move ${i}`] = 'a2a3';
    await store.lay(table, there);
    expect((await ask({ do: 'play', table, key: ANA, n: most, move: 'e2e4' })).moves).toHaveLength(most);
  });

  it('is only one of so many in a day', async () => {
    for (let i = 0; i < TABLES; i++) await open();
    expect(await deal({ do: 'open', game: 'chess', seat: 1, key: ANA }, store)).toEqual({ why: 'full' });
    now += 24 * 3600_000;
    await expect(open()).resolves.toMatch(TABLE);
  });

  it('is one for pool as well, where whoever puts one down goes on', { timeout: 20_000 }, async () => {
    const { table } = await ask({ do: 'open', game: 'pool', seat: 1, key: ANA });
    await ask({ do: 'sit', table, key: RUI });
    const shots = whole(0.013);
    expect(shots.some((_, i) => i > 0 && replayed(shots.slice(0, i)).turn === replayed(shots.slice(0, i - 1)).turn)).toBe(true);
    for (const [n, move] of shots.entries()) {
      const [key, other] = replayed(shots.slice(0, n)).turn === 1 ? [ANA, RUI] : [RUI, ANA];
      expect((await ask({ do: 'play', table, key: other, n, move })).moves, `shot ${n}, by whoever has to wait`).toHaveLength(n);
      expect((await ask({ do: 'play', table, key, n, move: 'e2e4' })).moves).toHaveLength(n);
      expect((await ask({ do: 'play', table, key, n, move })).moves).toHaveLength(n + 1);
    }
    for (const key of [ANA, RUI]) expect((await ask({ do: 'play', table, key, n: shots.length, move: '0 500 0 0' })).moves).toEqual(shots);
    expect((await ask({ do: 'again', table, key: RUI })).next).toMatch(TABLE);
  });

  it('does not write down any key', async () => {
    const table = await two();
    const all = JSON.stringify(await store.read(table));
    for (const key of [ANA, RUI]) expect(all).not.toContain(key);
  });
});

describe('the door to it', () => {
  const at = 'https://house.example/api/table/';
  const post = (body: unknown, headers: Record<string, string> = {}) => new Request(at, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers });
  const good: Ask = { do: 'open', game: 'chess', seat: 1, key: ANA };

  it('answers pages of this house, and nobody else', async () => {
    const it = await answer(post(good, { 'sec-fetch-site': 'same-origin' }), store);
    expect(it.status).toBe(200);
    expect(it.headers.get('cache-control')).toBe('no-store');
    expect(await it.json()).toMatchObject({ seat: 1 });
    for (const from of ['cross-site', 'same-site', 'none']) expect((await answer(post(good, { 'sec-fetch-site': from }), store)).status, from).toBe(403);
    expect((await answer(new Request(at), store)).status).toBe(405);
  });

  it('takes nothing that makes no sense', async () => {
    const table = 'a'.repeat(16);
    for (const it of ['', '{', '[]', 'null', '7', {}, { ...good, key: 'short' }, { ...good, seat: 2 }, { ...good, game: 'toString' }, { do: 'look', table: '../x', key: ANA }, { do: 'burn', table, key: ANA }, { do: 'play', table, key: ANA, n: 0.5, move: 'e2e4' }, { do: 'play', table, key: ANA, n: 0, move: 'x'.repeat(40) }, { ...good, more: 'x'.repeat(500) }])
      expect((await answer(post(it), store)).status, JSON.stringify(it)).toBe(400);
    expect(isAsk({ do: 'look', table, key: ANA })).toBe(true);
  });

  it('is where Vercel looks for it, and says that it is closed as long as there is no database', async () => {
    const it = await table.fetch(post(good));
    expect(it.status).toBe(200);
    expect(await it.json()).toEqual({ why: 'closed' });
  });

  it('says that it is closed when there is nowhere to keep a table, or that place does not answer', async () => {
    expect(await (await answer(post(good), null)).json()).toEqual({ why: 'closed' });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken: Store = { ...store, count: () => Promise.reject(new Error('nobody there')) };
    expect(await (await answer(post(good), broken)).json()).toEqual({ why: 'closed' });
    expect(quiet).toHaveBeenCalledOnce();
    expect(JSON.stringify(quiet.mock.calls)).not.toContain(ANA);
    quiet.mockRestore();
  });
});

/** As much of Redis as is needed here, and it answers the way Upstash does. */
function redis() {
  const all = new Map<string, Map<string, string>>();
  const until = new Map<string, number>();
  const asked: { url: string; token: string | null }[] = [];
  const does: Record<string, (name: string, ...more: string[]) => unknown> = {
    HGETALL: (name) => [...(all.get(name) ?? [])].flat(),
    HSETNX(name, k, v) {
      const it = all.get(name) ?? all.set(name, new Map()).get(name)!;
      if (it.has(k!)) return 0;
      it.set(k!, v!);
      return 1;
    },
    HSET(name, ...more) {
      const it = all.get(name) ?? all.set(name, new Map()).get(name)!;
      for (let i = 0; i < more.length; i += 2) it.set(more[i]!, more[i + 1]!);
      return more.length / 2;
    },
    INCR(name) {
      const it = all.get(name) ?? all.set(name, new Map()).get(name)!;
      it.set('', String(Number(it.get('') ?? 0) + 1));
      return Number(it.get(''));
    },
    EXPIRE(name, seconds) {
      until.set(name, Number(seconds));
      return 1;
    },
  };
  const ask = ((url: string, init: RequestInit) => {
    asked.push({ url, token: new Headers(init.headers).get('authorization') });
    const commands = JSON.parse(init.body as string) as [string, string, ...string[]][];
    return Promise.resolve(Response.json(commands.map(([what, ...rest]) => ({ result: does[what]!(...rest) }))));
  }) as typeof fetch;
  return { ask, asked, until };
}

describe('the store at Upstash', () => {
  it('keeps a whole game the same way as the one at home', async () => {
    const { ask: line, asked, until } = redis();
    store = upstash('https://store.example/', 'secret', line);
    const table = await two();
    expect(await play(table, FOOL)).toMatchObject({ moves: FOOL, seat: -1, free: 0 });
    expect(await deal({ do: 'look', table: 'z'.repeat(16), key: ANA }, store)).toEqual({ why: 'gone' });
    expect(new Set(asked.map(({ url }) => url))).toEqual(new Set(['https://store.example/pipeline']));
    expect(new Set(asked.map(({ token }) => token))).toEqual(new Set(['Bearer secret']));
    // Everything in there has an end.
    expect(until.get(`table:${table}`)).toBe(WEEK);
    expect([...until.keys()].some((name) => name.startsWith('count:tables:'))).toBe(true);
  });

  it('says so when something is wrong, instead of pretending that there is nothing', async () => {
    const says = (body: unknown, status = 200) => upstash('https://store.example', 'secret', (() => Promise.resolve(Response.json(body, { status }))) as typeof fetch);
    await expect(says({ error: 'Unauthorized' }, 401).read('x')).rejects.toThrow('Unauthorized');
    await expect(says([{ error: 'ERR max requests limit exceeded' }]).read('x')).rejects.toThrow('max requests');
  });
});
