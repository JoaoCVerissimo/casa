import { afterEach, describe, expect, it, vi } from 'vitest';
import { sent } from './sent';

afterEach(() => vi.unstubAllGlobals());

/** A server that says one thing after the other. */
function server(...says: (Response | Error)[]) {
  const ask = vi.fn(async () => {
    const it = says.shift();
    if (!it || it instanceof Error) throw it ?? new Error('Nobody asked for that much.');
    return it;
  });
  vi.stubGlobal('fetch', ask);
  return ask;
}
const list = () => sent(() => '/list.json', (it) => it.json() as Promise<string[]>);

describe('a list that is sent for', () => {
  it('comes once, however many people want it', async () => {
    const ask = server(Response.json(['a']));
    const get = list();
    expect(ask).not.toHaveBeenCalled();
    expect(await Promise.all([get(), get()])).toEqual([['a'], ['a']]);
    expect(await get()).toEqual(['a']);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('gets asked for again if it got lost, if the server is in trouble, and if only half of it is there', async () => {
    const ask = server(new TypeError('Failed to fetch'), new Response('', { status: 503 }), new Response('["a'), Response.json(['a']));
    const get = list();
    for (let i = 0; i < 3; i++) await expect(get()).rejects.toThrow();
    expect(await get()).toEqual(['a']);
    expect(ask).toHaveBeenCalledTimes(4);
  });
});
