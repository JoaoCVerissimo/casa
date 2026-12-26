import { beforeEach, describe, expect, it } from 'vitest';
import { count, DAY, lineOf, memory, pairs, upstash, type Line } from './line.ts';

let now = 0;
let line: Line;
beforeEach(() => {
  now = Date.UTC(2026, 11, 26, 12);
  line = memory(() => now);
});
/** Only what the last one says. */
const says = async (...all: Parameters<Line>) => (await line(...all)).at(-1);

describe('the memory of this computer answers the way Redis does', () => {
  it('for a text, which can have an end, and be read only once', async () => {
    expect(await says(['GET', 'a'])).toBeNull();
    expect(await says(['SET', 'a', 'one', 'EX', 60, 'NX'])).toBe('OK');
    expect(await says(['SET', 'a', 'two', 'EX', 60, 'NX'])).toBeNull();
    expect(await says(['GET', 'a'])).toBe('one');
    now += 60_000;
    expect(await says(['EXISTS', 'a'])).toBe(0);
    await line(['SET', 'b', 'once']);
    expect(await line(['GETDEL', 'b'], ['GETDEL', 'b'])).toEqual(['once', null]);
    expect(await line(['SET', 'c', '1'], ['DEL', 'c'], ['DEL', 'c'])).toEqual(['OK', 1, 0]);
  });

  it('for slips of paper, where the first one counts', async () => {
    expect(await line(['HSETNX', 't', 'a', '1'], ['HSETNX', 't', 'a', '2'], ['HSET', 't', 'b', '3', 'c', '4'])).toEqual([1, 0, 2]);
    expect(pairs(await says(['HGETALL', 't']))).toEqual([['a', '1'], ['b', '3'], ['c', '4']]);
    expect(pairs(await says(['HGETALL', 'nothing']))).toEqual([]);
    expect(await line(['HGET', 't', 'b'], ['HMGET', 't', 'b', 'z'], ['HKEYS', 't'], ['HDEL', 't', 'b', 'z'], ['HKEYS', 't'], ['HGET', 'nothing', 'b'])).toEqual(['3', ['3', null], ['a', 'b', 'c'], 1, ['a', 'c'], null]);
    await line(['EXPIRE', 't', 5]);
    now += 5000;
    expect(pairs(await says(['HGETALL', 't']))).toEqual([]);
  });

  it('for a list with the lowest first, where everybody keeps their lowest', async () => {
    await line(['ZADD', 'z', 'LT', 5, 'ana'], ['ZADD', 'z', 'LT', 3, 'rui'], ['ZADD', 'z', 'LT', 9, 'ana'], ['ZADD', 'z', 'LT', -4, 'eva'], ['ZADD', 'z', 'LT', 1, 'ana']);
    expect(pairs(await says(['ZRANGE', 'z', 0, 9, 'WITHSCORES']))).toEqual([['eva', '-4'], ['ana', '1'], ['rui', '3']]);
    expect(await says(['ZREMRANGEBYRANK', 'z', 2, -1])).toBe(1);
    expect(await says(['ZREMRANGEBYRANK', 'z', 2, -1])).toBe(0);
    expect(pairs(await says(['ZRANGE', 'z', 0, 0, 'WITHSCORES']))).toEqual([['eva', '-4']]);
  });

  it('but says so when it does not know something', () => {
    expect(() => line(['FLUSHALL', ''])).toThrow('FLUSHALL');
  });
});

it('counts by the day, and forgets the day before', async () => {
  expect([await count(line, 'x', now), await count(line, 'x', now), await count(line, 'y', now)]).toEqual([1, 2, 1]);
  now += DAY * 1000;
  expect(await count(line, 'x', now)).toBe(1);
});

it('reads names and what belongs to them, however they come', () => {
  for (const it of [['a', 1, 'b', 2], [['a', 1], ['b', 2]], { a: 1, b: 2 }]) expect(pairs(it)).toEqual([['a', '1'], ['b', '2']]);
  expect(pairs(null)).toEqual([]);
});

it('says so when something is wrong at Upstash, instead of pretending that there is nothing', async () => {
  const there = (body: unknown, status = 200) => upstash('https://store.example', 'secret', (() => Promise.resolve(Response.json(body, { status }))) as typeof fetch);
  await expect(there({ error: 'Unauthorized' }, 401)(['GET', 'x'])).rejects.toThrow('Unauthorized');
  await expect(there([{ error: 'ERR max requests limit exceeded' }])(['GET', 'x'])).rejects.toThrow('max requests');
  expect(lineOf({})).toBeNull();
  expect(lineOf({ KV_REST_API_URL: 'https://store.example', KV_REST_API_TOKEN: 'secret' })).toBeTypeOf('function');
});
