import { expect, it } from 'vitest';
import { fits, TRIES, Wrong } from './lock.ts';

it('no address stays for longer than an hour, once somebody else has tried', async () => {
  let now = Date.UTC(2027, 0, 2);
  const wrong = new Wrong(() => now);
  const guess = (who: string) => fits(null, 'x'.repeat(43), wrong, who);
  await guess('192.0.2.1');
  for (let i = 0; i < TRIES; i++) await guess('192.0.2.2');
  now += 1800_000;
  await guess('192.0.2.1');
  await guess('192.0.2.3');
  now += 1800_000;
  // The second one has not been back for an hour. The first one has.
  expect(await guess('192.0.2.4')).toBe('no');
  expect(wrong.size).toBe(3);
  expect(await guess('192.0.2.2')).toBe('no');
  now += 3600_000;
  expect(wrong.slow('192.0.2.5')).toBe(false);
  expect(wrong.size).toBe(0);
});
