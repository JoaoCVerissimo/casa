import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { game } from '../../../test/pinball.ts';
import { clear } from '../../../test/pool.ts';
import { memory, pairs, type Line } from '../../server/line.ts';
import { solve } from '../patience/solve.ts';
import { dealOfDay, written } from '../patience/today.ts';
import { Play } from '../pinball/play.ts';
import { cleared } from '../pool/alone.ts';
import { answer, best, claim, CLAIMS, LIES, TRIALS } from './service.ts';
import { MANY, rude, type Best, type BoardName, type Claim } from './wire.ts';

const DAY = '2026-12-26';
let now = 0;
let line: Line;
beforeEach(() => {
  now = Date.UTC(2026, 11, 26, 12);
  line = memory(() => now);
});

/** One real game of each, and how it ended. */
const real = {} as Record<'pinball' | 'pool' | 'patience', Omit<Claim, 'name'>>;
beforeAll(() => {
  const it = game(new Play(), 3);
  const strokes = clear(0.0113);
  const moves = solve(dealOfDay(DAY), 400_000)!.map(written);
  real.pinball = { board: 'pinball', value: it.score.points, proof: [...it.log] };
  real.pool = { board: 'pool', value: cleared(strokes)!, proof: strokes };
  real.patience = { board: `patience ${DAY}`, value: moves.length, proof: moves };
}, 60_000);

/** Fills a list with people nobody has to beat fairly. */
const crowd = (board: BoardName, value: (i: number) => number) => line(...Array.from({ length: MANY }, (_, i) => ['ZADD', `best:${board}`, 'LT', value(i), `Q${String.fromCharCode(65 + i)}Q`] as const));

describe('the lists of the best', () => {
  it('take a real game of each kind', async () => {
    for (const it of Object.values(real)) expect(await claim({ ...it, name: 'ANA' }, line, now), it.board).toEqual({ best: [{ name: 'ANA', value: it.value }] });
  });

  it('take nothing that does not end the way somebody says', async () => {
    for (const it of Object.values(real)) {
      const better = it.board === 'pinball' ? it.value + 10 : it.value - 1;
      expect(await claim({ ...it, name: 'ANA', value: better }, line, now), it.board).toEqual({ why: 'wrong' });
      expect(await claim({ ...it, name: 'ANA', proof: it.proof.slice(1) }, line, now), it.board).toEqual({ why: 'wrong' });
      expect(await best(line, it.board)).toEqual([]);
    }
  });

  it('put the best first, and among equals whoever was faster', async () => {
    await claim({ ...real.pool, name: 'ANA' }, line, now);
    await claim({ ...real.pool, name: 'RUI' }, line, now + 1000);
    await line(['ZADD', 'best:pool', 'LT', real.pool.value - 1, 'EVA'], ['ZADD', 'best:pinball', 'LT', -real.pinball.value - 500, 'EVA']);
    expect((await best(line, 'pool')).map((b) => b.name)).toEqual(['EVA', 'ANA', 'RUI']);
    expect(await claim({ ...real.pinball, name: 'ANA' }, line, now)).toEqual({ best: [{ name: 'EVA', value: real.pinball.value + 500 }, { name: 'ANA', value: real.pinball.value }] });
  });

  /** What really lies in the database. */
  const kept = async (board: BoardName) => pairs((await line(['ZRANGE', `best:${board}`, 0, -1, 'WITHSCORES']))[0]).map(([who, rank]) => [who, Number(rank)]);

  it('do not know when somebody came, only who was there before them', async () => {
    for (const it of [real.pinball, real.pool]) {
      const least = it.board === 'pinball' ? -it.value : it.value;
      for (const name of ['RUI', 'EVA', 'ANA']) {
        await claim({ ...it, name }, line, now);
        now += 12_345_678;
      }
      expect(await kept(it.board)).toEqual([['RUI', least], ['EVA', least + 0.001], ['ANA', least + 0.002]]);
    }
  });

  it('keep the order of those who came when the moment was still written down, and forget the moment', async () => {
    for (const it of [real.pinball, real.pool]) {
      const least = it.board === 'pinball' ? -it.value : it.value;
      const old = (name: string, rank: number, at: number) => ['ZADD', `best:${it.board}`, 'LT', rank + at / 1e14, name] as const;
      await line(old('TOM', least, now - 9000), old('RUI', least, now - 5000), old('EVA', least - 1, now - 1000), old('ZOE', least + 1, now - 7000));
      const first = await best(line, it.board);
      expect(first.map((b) => b.name)).toEqual(['EVA', 'TOM', 'RUI', 'ZOE']);
      const { best: then } = (await claim({ ...it, name: 'ANA' }, line, now)) as { best: Best[] };
      expect(then).toEqual([...first.slice(0, 3), { name: 'ANA', value: it.value }, first[3]]);
      expect(await kept(it.board)).toEqual([['EVA', least - 1], ['TOM', least], ['RUI', least + 0.001], ['ANA', least + 0.002], ['ZOE', least + 1]]);
      // Somebody gets better, and another one is taken off by hand. Whoever comes next is still the last of their kind.
      await line(old('TOM', least - 2, 0), ['ZREMRANGEBYRANK', `best:${it.board}`, 1, 1]);
      await claim({ ...it, name: 'AAA' }, line, now);
      expect(await kept(it.board)).toEqual([['TOM', least - 2], ['RUI', least], ['ANA', least + 0.001], ['AAA', least + 0.002], ['ZOE', least + 1]]);
    }
  });

  it('know everybody only once, with the best they have done', async () => {
    await line(['ZADD', 'best:pool', 'LT', real.pool.value + 5, 'ANA']);
    expect(await claim({ ...real.pool, name: 'ANA' }, line, now)).toEqual({ best: [{ name: 'ANA', value: real.pool.value }] });
    // The same once more changes nothing.
    now += 5000;
    expect(await claim({ ...real.pool, name: 'ANA' }, line, now)).toEqual({ best: [{ name: 'ANA', value: real.pool.value }] });
  });

  it('never get longer, and whoever is not good enough does not cost anything', async () => {
    await crowd('pool', (i) => real.pool.value - 3 + i);
    const { best: after } = (await claim({ ...real.pool, name: 'ANA' }, line, now)) as { best: { name: string }[] };
    expect(after).toHaveLength(MANY);
    expect(after.map((b) => b.name)).toContain('ANA');
    await crowd('pinball', () => -real.pinball.value - 10_000);
    const asked = vi.fn(line);
    expect(await claim({ ...real.pinball, name: 'ANA' }, asked, now)).toMatchObject({ best: expect.not.arrayContaining([expect.objectContaining({ name: 'ANA' })]) as unknown });
    expect(asked).toHaveBeenCalledOnce();
  });

  it('of the day only take the cards of that day, and are gone after a while', async () => {
    const mine = { ...real.patience, name: 'ANA' };
    // Whoever has begun before midnight may finish.
    expect(await claim(mine, line, Date.UTC(2026, 11, 27, 1))).toHaveProperty('best');
    for (const at of [Date.UTC(2026, 11, 28, 1), Date.UTC(2026, 11, 24, 23)]) expect(await claim({ ...mine, name: 'RUI' }, line, at)).toEqual({ why: 'wrong' });
    now += 4 * 24 * 3600_000;
    expect(await best(line, real.patience.board)).toEqual([]);
  });

  it('are closed for the day once too many want to be on them', async () => {
    for (let i = 0; i < CLAIMS; i++) await line(['INCR', `count:claims:${DAY}`]);
    expect(await claim({ ...real.pool, name: 'ANA' }, line, now)).toEqual({ why: 'full' });
  });

  it('do not let anybody keep the server busy with made-up games', async () => {
    const lie = { ...real.pool, name: 'EVA', proof: real.pool.proof.slice(1) };
    for (let i = 0; i < LIES; i++) expect(await claim(lie, line, now)).toEqual({ why: 'wrong' });
    expect(await claim(lie, line, now)).toEqual({ why: 'full' });
    now += 24 * 3600_000;
    expect(await claim({ ...real.pool, name: 'ANA' }, line, now)).toHaveProperty('best');
  });

  it('play a game again for whoever only asks, and write nothing down', async () => {
    for (const it of Object.values(real)) {
      await line(['ZADD', `best:${it.board}`, 'LT', it.board === 'pinball' ? -1 : 900, 'EVA']);
      const before = await best(line, it.board);
      expect(await claim({ ...it, name: 'ANA?' }, line, now), it.board).toEqual({ best: [{ name: 'ANA', value: it.value }] });
      expect(await claim({ ...it, name: 'ANA?', proof: it.proof.slice(1) }, line, now), it.board).toEqual({ why: 'wrong' });
      // Nor can anybody spoil it for whoever has that name.
      expect(await claim({ ...it, name: 'EVA?' }, line, now), it.board).toEqual({ best: [{ name: 'EVA', value: it.value }] });
      expect(await best(line, it.board), it.board).toEqual(before);
    }
    expect(await claim({ ...real.pool, name: 'WTF?' }, line, now)).toEqual({ why: 'rude' });
  });

  it('have enough of whoever only asks, and stay open for everybody else', async () => {
    const asks = { ...real.pool, name: 'ANA?', proof: [] };
    for (let i = 0; i < TRIALS; i++) expect(await claim(asks, line, now)).toEqual({ why: 'wrong' });
    expect(await claim(asks, line, now)).toEqual({ why: 'full' });
    expect(await claim({ ...real.pool, name: 'ANA' }, line, now)).toHaveProperty('best');
  });

  it('do not take every word', async () => {
    expect(await claim({ ...real.pool, name: 'WTF' }, line, now)).toEqual({ why: 'rude' });
    for (const fine of ['ANA', 'RUI', 'JCV', 'AAA', 'ZZZ']) expect(rude(fine)).toBe(false);
  });
});

describe('the door to them', () => {
  const at = 'https://house.example/api/scores/';
  const post = (it: unknown) => new Request(at, { method: 'POST', body: JSON.stringify(it) });

  it('lets anybody look, and Vercel remembers it for a minute', async () => {
    await claim({ ...real.pool, name: 'ANA' }, line, now);
    const it = await answer(new Request(`${at}?board=pool`), line);
    expect(it.headers.get('cache-control')).toContain('s-maxage=60');
    expect(await it.json()).toEqual({ best: [{ name: 'ANA', value: real.pool.value }] });
    for (const board of ['', '?board=chess', '?board=patience', '?board=patience%20yesterday', '?board=__proto__']) expect((await answer(new Request(at + board), line)).status, board).toBe(400);
  });

  it('takes a game, and nothing that makes no sense', async () => {
    const good = { ...real.pool, name: 'ANA' };
    expect(await (await answer(post(good), line)).json()).toHaveProperty('best');
    for (const bad of [{ ...good, name: 'ana' }, { ...good, name: 'ANAS' }, { ...good, name: 'AN?' }, { ...good, name: 'ANA??' }, { ...good, board: 'chess' }, { ...good, value: 1.5 }, { ...good, value: '20' }, { ...good, proof: 'all of it' }, { ...good, proof: [1, 2] }, { ...good, proof: Array.from({ length: 60_000 }, () => 'a') }]) expect((await answer(post(bad), line)).status, JSON.stringify(bad).slice(0, 80)).toBe(400);
  });

  it('says that it is closed when there is no database, or it does not answer', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const no of [null, () => Promise.reject(new Error('nobody there'))]) {
      expect(await (await answer(new Request(`${at}?board=pool`), no)).json()).toEqual({ why: 'closed' });
      expect(await (await answer(post({ ...real.pool, name: 'ANA' }), no)).json()).toEqual({ why: 'closed' });
    }
    quiet.mockRestore();
  });
});
