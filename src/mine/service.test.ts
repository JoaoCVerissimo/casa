import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PASSWORD, testLock } from '../../test/lock.ts';
import { memory, type Line } from '../server/line.ts';
import { houseOf, TRIES, Wrong, type House } from '../server/lock.ts';
import { bytes, keysOf, lock, unlock, type Keys } from './secret.ts';
import { answer, YEAR } from './service.ts';
import type { Ask, Reply } from './wire.ts';

let house: House;
let me: Keys;
let stranger: Keys;
beforeAll(async () => {
  house = houseOf({ HOUSE_LOCK: await testLock() })!;
  me = await keysOf(PASSWORD, bytes(house.salt), house.rounds);
  stranger = await keysOf('I have only guessed', bytes(house.salt), house.rounds);
});

let now = 0;
let line: Line;
let wrong: Wrong;
beforeEach(() => {
  now = Date.UTC(2026, 11, 26, 12);
  line = memory(() => now);
  wrong = new Wrong(() => now);
});
const post = (it: unknown, from = '192.0.2.1') => new Request('https://house.example/api/mine/', { method: 'POST', headers: { 'x-real-ip': from }, body: JSON.stringify(it) });
const ask = async (it: Ask, from?: string, of: House | null = house) => (await (await answer(post(it, from), line, of, wrong)).json()) as Reply;

describe('a password', () => {
  it('always makes the same keys, and only that one does', async () => {
    const again = await keysOf(PASSWORD, bytes(house.salt), house.rounds);
    expect(again.shown).toBe(me.shown);
    expect(await unlock(again.key, await lock(me.key, { a: ['ã', 1] }, 'x'), 'x')).toEqual({ a: ['ã', 1] });
    expect(stranger.shown).not.toBe(me.shown);
    expect((await keysOf(PASSWORD, bytes(house.salt), house.rounds + 1)).shown).not.toBe(me.shown);
    expect((await keysOf('coração', bytes(house.salt), 10)).shown).toBe((await keysOf('coração'.normalize('NFD'), bytes(house.salt), 10)).shown);
  });

  it('locks something so that nobody else can read it, change it, or pass it off as something else', async () => {
    const text = await lock(me.key, 'where I am in my book', 'trunk 4');
    await expect(unlock(stranger.key, text, 'trunk 4')).rejects.toThrow();
    await expect(unlock(me.key, text, 'trunk 5')).rejects.toThrow();
    await expect(unlock(me.key, (text.startsWith('A') ? 'B' : 'A') + text.slice(1), 'trunk 4')).rejects.toThrow();
    // Twice the same does not look the same.
    expect(await lock(me.key, 'where I am in my book', 'trunk 4')).not.toBe(text);
    // Nobody gets the key itself, not even the page that uses it.
    await expect(crypto.subtle.exportKey('raw', me.key)).rejects.toThrow();
  });
});

describe('the lock of the house', () => {
  it('only takes a value that makes sense', async () => {
    const good = await testLock();
    expect(houseOf({ HOUSE_LOCK: ` ${good}\n` })).toEqual(house);
    for (const bad of [undefined, '', 'password', good.slice(0, -1), `2${good.slice(1)}`]) expect(houseOf({ HOUSE_LOCK: bad })).toBeNull();
  });

  it('tells anybody how it is made, and never what fits', async () => {
    expect(await ask({ do: 'lock' })).toEqual({ lock: { salt: house.salt, rounds: house.rounds } });
    expect(await ask({ do: 'lock' }, undefined, null)).toEqual({ lock: null });
  });

  it('lets nobody in without the password, and nobody at all without a lock', async () => {
    const asked = vi.fn(line);
    const before = line;
    line = asked;
    for (const it of [{ do: 'look', have: 0 }, { do: 'put', after: 0, text: 'AAAA' }, { do: 'empty' }] as const) {
      expect(await ask({ ...it, proof: stranger.shown } as Ask)).toEqual({ why: 'no' });
      expect(await ask({ ...it, proof: me.shown } as Ask, '192.0.2.2', null)).toEqual({ why: 'no' });
    }
    // The fingerprint is not the proof either.
    expect(await ask({ do: 'look', have: 0, proof: house.print })).toEqual({ why: 'no' });
    // And whoever stands outside costs nothing.
    expect(asked).not.toHaveBeenCalled();
    line = before;
  });

  it('makes whoever guesses wait, and nobody else', async () => {
    for (let i = 0; i < TRIES; i++) expect(await ask({ do: 'look', have: 0, proof: stranger.shown })).toEqual({ why: 'no' });
    expect(await ask({ do: 'look', have: 0, proof: stranger.shown })).toEqual({ why: 'slow' });
    // Not even the right one says that it is the right one.
    expect(await ask({ do: 'look', have: 0, proof: me.shown })).toEqual({ why: 'slow' });
    expect(await ask({ do: 'look', have: 0, proof: me.shown }, '192.0.2.7')).toEqual({ at: 0 });
    now += 3600_000;
    expect(await ask({ do: 'look', have: 0, proof: me.shown })).toEqual({ at: 0 });
  });
});

describe('the trunk', () => {
  const look = (have = 0) => ask({ do: 'look', proof: me.shown, have });
  const put = (after: number, text: string) => ask({ do: 'put', proof: me.shown, after, text });

  it('gives back what somebody has put in, and only if they do not have it yet', async () => {
    expect(await look()).toEqual({ at: 0 });
    expect(await put(0, 'one')).toEqual({ at: 1 });
    expect(await look()).toEqual({ at: 1, text: 'one' });
    expect(await look(1)).toEqual({ at: 1 });
    expect(await put(1, 'two')).toEqual({ at: 2 });
    expect(await look(1)).toEqual({ at: 2, text: 'two' });
  });

  it('never lets one device undo what another one has just done', async () => {
    await put(0, 'one');
    const both = await Promise.all([put(1, 'phone'), put(1, 'computer')]);
    expect(both).toContainEqual({ at: 2 });
    expect(both).toContainEqual({ why: 'old' });
    expect(await put(0, 'late')).toEqual({ why: 'old' });
    expect(await put(7, 'future')).toEqual({ why: 'old' });
  });

  it('does not collect old ones', async () => {
    for (let i = 0; i < 9; i++) await put(i, `n${i + 1}`);
    expect((await line(['HKEYS', 'trunk']))[0]).toEqual(['7', '8', '9']);
    expect(await look()).toEqual({ at: 9, text: 'n9' });
  });

  it('can be emptied, and the other devices hear about it', async () => {
    await put(0, 'one');
    await put(1, 'two');
    expect(await ask({ do: 'empty', proof: me.shown })).toEqual({ at: 3 });
    expect(await line(['HGETALL', 'trunk'])).toEqual([['3', '']]);
    expect(await look(2)).toEqual({ at: 3, text: '' });
    expect(await put(3, 'again')).toEqual({ at: 4 });
  });

  it('is empty by itself if nobody comes by for more than a year', async () => {
    await put(0, 'one');
    now += YEAR * 1000;
    expect(await look(1)).toEqual({ at: 0 });
  });

  it('takes nothing that makes no sense', async () => {
    const proof = me.shown;
    for (const bad of [{}, { do: 'look' }, { do: 'look', proof }, { do: 'look', proof, have: -1 }, { do: 'look', proof: 'x', have: 0 }, { do: 'put', proof, after: 0, text: '' }, { do: 'put', proof, after: 0, text: 'hello there' }, { do: 'put', proof, after: '0', text: 'a' }, { do: 'toString', proof }]) expect((await answer(post(bad), line, house, wrong)).status, JSON.stringify(bad)).toBe(400);
  });
});
