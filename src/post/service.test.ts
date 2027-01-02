import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCK, PASSWORD, testLock } from '../../test/lock.ts';
import { bytes, keysOf } from '../mine/secret.ts';
import { memory, type Command, type Line } from '../server/line.ts';
import { houseOf, TRIES, Wrong, type House } from '../server/lock.ts';
import { codeIn, keysTo, newCode } from './code.ts';
import { answer, isAsk } from './service.ts';
import { AGAIN, LONG, RINGS, WAITS, type Ask, type Reply } from './wire.ts';

const house = houseOf({ HOUSE_LOCK: LOCK })!;
const ID = 'n'.repeat(43);
let proof = '';
beforeAll(async () => {
  proof = (await keysOf(PASSWORD, bytes(house.salt), house.rounds)).shown;
});

let now = 0;
let line: Line;
let wrong: Wrong;
beforeEach(() => {
  now = Date.UTC(2026, 11, 26, 12);
  line = memory(() => now);
  wrong = new Wrong(() => now);
});
const post = (it: unknown, from = '192.0.2.1') => new Request('https://house.example/api/post/', { method: 'POST', headers: { 'x-real-ip': from }, body: JSON.stringify(it) });
const ask = async (it: Ask, from?: string, of: House | null = house) => (await (await answer(post(it, from), line, of, wrong)).json()) as Reply;

describe('a note', () => {
  it('can be read once, by whoever is first, and is gone after that', async () => {
    expect(await ask({ do: 'leave', proof, id: ID, text: 'locked', wait: 'day' })).toEqual({ ok: true });
    // Whoever only looks does not open it.
    expect(await ask({ do: 'peek', id: ID })).toEqual({ what: 'note' });
    expect(await ask({ do: 'peek', id: ID })).toEqual({ what: 'note' });
    const both = await Promise.all([ask({ do: 'open', id: ID }), ask({ do: 'open', id: ID })]);
    expect(both).toContainEqual({ text: 'locked' });
    expect(both).toContainEqual({ why: 'gone' });
    expect(await ask({ do: 'peek', id: ID })).toEqual({ why: 'gone' });
  });

  const [MINE, OTHER] = ['m'.repeat(43), 'o'.repeat(43)];
  const leave = () => ask({ do: 'leave', proof, id: ID, text: 'locked', wait: 'week' });

  it('comes again for whoever has opened it, if the answer got lost, and for nobody else', async () => {
    await leave();
    expect(await ask({ do: 'open', id: ID, word: MINE })).toEqual({ text: 'locked' });
    for (const it of [{ word: OTHER }, {}]) expect(await ask({ do: 'open', id: ID, ...it })).toEqual({ why: 'gone' });
    expect(await ask({ do: 'peek', id: ID })).toEqual({ why: 'gone' });
    now += AGAIN * 1000 - 1;
    expect(await ask({ do: 'open', id: ID, word: MINE })).toEqual({ text: 'locked' });
    // Asking again does not give anybody more time.
    now += 2;
    expect(await ask({ do: 'open', id: ID, word: MINE })).toEqual({ why: 'gone' });
  });

  it('has one reader, however many come at once', async () => {
    await leave();
    const all = await Promise.all([MINE, OTHER, MINE, OTHER, undefined].map((word) => ask({ do: 'open', id: ID, word })));
    expect(all.filter((it) => 'text' in it).length).toBeGreaterThan(0);
    const [mine, others] = await Promise.all([MINE, OTHER].map((word) => ask({ do: 'open', id: ID, word })));
    expect([mine, others]).toEqual([{ text: 'locked' }, { why: 'gone' }]);
    expect([all[1], all[3], all[4]]).toEqual(Array(3).fill({ why: 'gone' }));
  });

  it('is gone for good once it has arrived, and when somebody takes it back', async () => {
    await leave();
    await ask({ do: 'open', id: ID, word: MINE });
    await ask({ do: 'away', id: ID });
    expect(await ask({ do: 'open', id: ID, word: MINE })).toEqual({ why: 'gone' });
    expect(await line(['EXISTS', `post:copy:${ID}`])).toEqual([0]);
  });

  it('gets to whoever opens it even if there is no room for the copy, and the word is not written down', async () => {
    await leave();
    const all: Command[] = [];
    const full: Line = (...list) => (all.push(...list), list.some(([does]) => does === 'SET') ? Promise.reject(new Error('full')) : line(...list));
    expect(await (await answer(post({ do: 'open', id: ID, word: MINE }), full, house, wrong)).json()).toEqual({ text: 'locked' });
    expect(all.some(([does]) => does === 'SET')).toBe(true);
    expect(JSON.stringify(all)).not.toContain(MINE);
  });

  it('is thrown away when its time is up, and when somebody takes it back', async () => {
    for (const wait of ['hour', 'day', 'week'] as const) {
      await ask({ do: 'leave', proof, id: ID, text: 'locked', wait });
      now += WAITS[wait] * 1000 - 1000;
      expect(await ask({ do: 'peek', id: ID })).toEqual({ what: 'note' });
      now += 2000;
      expect(await ask({ do: 'open', id: ID })).toEqual({ why: 'gone' });
    }
    await ask({ do: 'leave', proof, id: ID, text: 'locked', wait: 'week' });
    expect(await ask({ do: 'away', id: ID })).toEqual({ ok: true });
    expect(await ask({ do: 'open', id: ID })).toEqual({ why: 'gone' });
  });

  it('never stays forever, whatever else happens', async () => {
    const all: Command[] = [];
    const watched: Line = (...list) => (all.push(...list), line(...list));
    for (const it of [{ do: 'leave', proof, id: ID, text: 'locked', wait: 'week' }, { do: 'ring', proof, id: ID }, { do: 'say', id: ID, as: 'guest', text: 'here' }, { do: 'open', id: ID, word: MINE }] as Ask[]) await answer(post(it), watched, house, wrong);
    for (const [does, key] of all.filter(([does]) => does === 'SET' || does === 'HSET')) expect(does === 'SET' ? all.some((it) => it[1] === key && it.includes('EX')) : all.some((it) => it[0] === 'EXPIRE' && it[1] === key), String(key)).toBe(true);
    now += WAITS.week * 1000 + 1000;
    expect(await line(['EXISTS', `post:note:${ID}`], ['EXISTS', `post:line:${ID}`])).toEqual([0, 0]);
  });
});

describe('a line between two devices', () => {
  it('passes on what each of them says, and nothing else', async () => {
    await ask({ do: 'ring', proof, id: ID });
    expect(await ask({ do: 'peek', id: ID })).toEqual({ what: 'line' });
    expect(await ask({ do: 'hear', id: ID, from: 'guest' })).toEqual({ text: null });
    await ask({ do: 'say', id: ID, as: 'guest', text: 'here' });
    expect(await ask({ do: 'hear', id: ID, from: 'guest' })).toEqual({ text: 'here' });
    expect(await ask({ do: 'hear', id: ID, from: 'host' })).toEqual({ text: null });
    await ask({ do: 'away', id: ID });
    expect(await ask({ do: 'hear', id: ID, from: 'guest' })).toEqual({ why: 'gone' });
  });

  it('is no use to anybody after a quarter of an hour, or without somebody who lives here at the other end', async () => {
    expect(await ask({ do: 'say', id: ID, as: 'guest', text: 'here' })).toEqual({ why: 'gone' });
    await ask({ do: 'ring', proof, id: ID });
    now += (RINGS + 1) * 1000;
    expect(await ask({ do: 'peek', id: ID })).toEqual({ why: 'gone' });
  });
});

describe('the office', () => {
  it('only lets whoever lives here hand out codes', async () => {
    const other = proof.replace(/^./, (c) => (c === 'A' ? 'B' : 'A'));
    expect(await ask({ do: 'leave', proof: other, id: ID, text: 'locked', wait: 'day' })).toEqual({ why: 'no' });
    expect(await ask({ do: 'ring', proof: other, id: ID })).toEqual({ why: 'no' });
    // Without a lock there is nobody who lives here.
    expect(await ask({ do: 'ring', proof, id: ID }, undefined, null)).toEqual({ why: 'no' });
    expect(await ask({ do: 'peek', id: ID })).toEqual({ why: 'gone' });
  });

  it('has enough of somebody who only tries codes, and of nobody else', async () => {
    for (let i = 0; i < TRIES; i++) expect(await ask({ do: 'peek', id: ID })).toEqual({ why: 'gone' });
    expect(await ask({ do: 'peek', id: ID })).toEqual({ why: 'slow' });
    expect(await ask({ do: 'open', id: ID })).toEqual({ why: 'slow' });
    expect(await ask({ do: 'leave', proof, id: ID, text: 'locked', wait: 'day' }, '192.0.2.2')).toEqual({ ok: true });
    now += 3600_000 + 1;
    expect(await ask({ do: 'peek', id: ID })).toEqual({ what: 'note' });
  });

  it('does not touch anything that makes no sense', async () => {
    const good: Ask = { do: 'leave', proof, id: ID, text: 'locked', wait: 'day' };
    expect(isAsk(good)).toBe(true);
    for (const bad of [{ ...good, id: 'x' }, { ...good, id: 7 }, { ...good, wait: 'year' }, { ...good, wait: 'toString' }, { ...good, text: '' }, { ...good, text: 'two words' }, { ...good, text: 'a'.repeat(LONG + 1) }, { ...good, proof: 'me' }, { do: 'say', id: ID, as: 'open', text: 'x' }, { do: 'hear', id: ID, from: 'open' }, { do: 'open', id: ID, word: 'me' }, { do: 'dance', id: ID }]) expect(isAsk(bad), JSON.stringify(bad).slice(0, 90)).toBe(false);
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await answer(post([]), line, house, wrong)).status).toBe(400);
    expect(await (await answer(post(good), () => Promise.reject(new Error('no line')), house, wrong)).json()).toEqual({ why: 'closed' });
    expect(await (await answer(post(good), null, house, wrong)).json()).toEqual({ why: 'closed' });
    quiet.mockRestore();
  });
});

describe('a code', () => {
  it('is understood however somebody types it', () => {
    for (let i = 0; i < 200; i++) {
      const it = newCode();
      expect(codeIn(it)).toBe(it);
      expect(codeIn(` #${it.toUpperCase().replaceAll('-', ' ')} `)).toBe(it);
    }
    for (const bad of ['', 'abcd-efgh', 'abcd-efgh-jkm0', 'abcd-efgh-jkml', 'abcd-efgh-jkmn-p']) expect(codeIn(bad), bad).toBeNull();
  });

  it('makes a name and a key, and the name does not give the key away', async () => {
    const [a, again, b] = await Promise.all([keysTo('abcd-efgh-jkmn'), keysTo('abcd-efgh-jkmn'), keysTo('abcd-efgh-jkmp')]);
    expect(a.shown).toMatch(/^[\w-]{43}$/);
    expect(again.shown).toBe(a.shown);
    expect(b.shown).not.toBe(a.shown);
    await expect(crypto.subtle.exportKey('raw', a.key)).rejects.toThrow();
  });
});

it('the lock the tests use is the one their password makes', async () => {
  expect(await testLock()).toBe(LOCK);
});
