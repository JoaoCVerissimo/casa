import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Refusal, sparing } from './ask';

const drawer = new Map<string, string>();
beforeEach(() => {
  drawer.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => drawer.get(k) ?? null, setItem: (k: string, v: string) => void drawer.set(k, v) });
});

describe('whoever answers for free', () => {
  let time = 1_000_000;
  const now = () => time;
  const answer = (...all: (number | Error)[]) => vi.fn(async () => {
    const it = all.length > 1 ? all.shift()! : all[0]!;
    if (it instanceof Error) throw it;
    return it;
  });

  it('is only asked again after a while', async () => {
    const get = answer(1, 2);
    expect(await sparing('a', 30, get, now)).toEqual({ at: time, it: 1 });
    time += 29 * 60_000;
    expect((await sparing('a', 30, get, now)).it).toBe(1);
    time += 2 * 60_000;
    expect((await sparing('a', 30, get, now)).it).toBe(2);
    expect(get).toHaveBeenCalledTimes(2);
  });
  it('is asked sooner when the last answer says that something is about to happen', async () => {
    const get = answer(1, 2, 3);
    const minutes = (it: number) => (it === 1 ? 5 : 30);
    await sparing('f', minutes, get, now);
    time += 6 * 60_000;
    expect((await sparing('f', minutes, get, now)).it).toBe(2);
    time += 6 * 60_000;
    expect((await sparing('f', minutes, get, now)).it).toBe(2);
    expect(get).toHaveBeenCalledTimes(2);
  });
  it('is only asked once, however many want to know', async () => {
    const get = answer(7);
    const all = await Promise.all([1, 2, 3].map(() => sparing('b', 30, get, now)));
    expect(all.map((k) => k.it)).toEqual([7, 7, 7]);
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('does not have to answer: then there is what they said before', async () => {
    const get = answer(5, new Error('no line'));
    const first = await sparing('c', 30, get, now);
    time += 60 * 60_000;
    expect(await sparing('c', 30, get, now)).toEqual({ ...first, old: true });
    // The line may be back in a moment, so the next one asks again.
    await sparing('c', 30, get, now);
    expect(get).toHaveBeenCalledTimes(3);
  });
  it('gets some rest once they have had enough', async () => {
    const get = answer(new Refusal('them', 429), 3);
    await expect(sparing('d', 30, get, now)).rejects.toThrow('them said 429');
    await expect(sparing('d', 30, get, now)).rejects.toThrow('does not want to be asked');
    expect(get).toHaveBeenCalledTimes(1);
    time += 16 * 60_000;
    expect((await sparing('d', 30, get, now)).it).toBe(3);
  });
  it('is asked every time where nobody may keep anything', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('full'); } });
    const get = answer(1, 2);
    expect((await sparing('e', 30, get, now)).it).toBe(1);
    expect((await sparing('e', 30, get, now)).it).toBe(2);
  });
});
