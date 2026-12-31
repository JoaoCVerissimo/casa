import { beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  vi.resetModules();
});

it('knows which book somebody has read in last', async () => {
  const { lately, remember } = await import('./places');
  expect(lately()).toBeNull();
  remember('one', 400, 1000, 1);
  remember('two', 100, 1000, 3);
  remember('three', 200, 1000, 2);
  expect(lately()).toBe('two');
});
it('and leaves out those that nobody has begun, and those that are over', async () => {
  const { forget, lately, remember } = await import('./places');
  remember('opened', 1, 1000, 9);
  remember('done', 1000, 1000, 8);
  remember('empty', 0, 0, 7);
  expect(lately()).toBeNull();
  remember('begun', 300, 1000, 1);
  expect(lately()).toBe('begun');
  forget('begun');
  expect(lately()).toBeNull();
});
