import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bring } from './bring';

describe('sending for a file', () => {
  const answers: (Response | Error)[] = [];
  const asked = vi.fn(async () => {
    const it = answers.shift()!;
    if (it instanceof Error) throw it;
    return it;
  });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', asked);
    asked.mockClear();
    answers.length = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const lost = new TypeError('Failed to fetch');
  const after = async (it: Promise<unknown>) => {
    const end = it.then((v) => v, (why: Error) => why);
    await vi.runAllTimersAsync();
    return end;
  };

  it('takes the first good answer', async () => {
    answers.push(new Response('light'));
    expect(await ((await after(bring('/a'))) as Response).text()).toBe('light');
    expect(asked).toHaveBeenCalledTimes(1);
  });
  it('asks again when it got lost, or when the server has too much to do', async () => {
    answers.push(lost, new Response('', { status: 503 }), new Response('light'));
    expect(await ((await after(bring('/a'))) as Response).text()).toBe('light');
    expect(asked).toHaveBeenCalledTimes(3);
  });
  it('gives up after four times', async () => {
    answers.push(lost, lost, lost, lost, new Response('too late'));
    expect(await after(bring('/a'))).toBe(lost);
    expect(asked).toHaveBeenCalledTimes(4);
  });
  it('takes what is on its way already, but only once', async () => {
    vi.stubGlobal('ahead', new Map([['/a', Promise.resolve(new Response('light'))]]));
    expect(await ((await after(bring('/a'))) as Response).text()).toBe('light');
    expect(asked).not.toHaveBeenCalled();
    // From now on nobody has to send for it ahead of time.
    expect(globalThis.ahead!.has('/a')).toBe(true);
    answers.push(new Response('the same light'));
    expect(await ((await after(bring('/a'))) as Response).text()).toBe('the same light');
    expect(asked).toHaveBeenCalledTimes(1);
  });
  it('asks again when that got lost', async () => {
    vi.stubGlobal('ahead', new Map([['/a', Promise.resolve(null)]]));
    answers.push(new Response('light'));
    expect(await ((await after(bring('/a'))) as Response).text()).toBe('light');
    expect(asked).toHaveBeenCalledTimes(1);
  });
  it('believes it when there is no such file', async () => {
    answers.push(new Response('', { status: 404 }), new Response('light'));
    expect(await after(bring('/a'))).toEqual(new Error('/a says 404'));
    expect(asked).toHaveBeenCalledTimes(1);
  });
});
