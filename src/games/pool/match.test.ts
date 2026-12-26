import { expect, test } from 'vitest';
import { chances, tried } from './chances';
import { Match } from './match';

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const settle = (it: Match) => {
  for (let i = 0; i < 3000 && it.run(1 / 60); i++);
};

test('Somebody who takes the easiest ball every time clears the table, every shot counts, and the white one always comes back.', { timeout: 40_000 }, () => {
  const it = new Match();
  const dice = random(9);
  expect(it.many).toBe(15);
  it.aim(0.0113);
  it.shoot(1);
  settle(it);
  expect(it.shots).toBeGreaterThanOrEqual(1);
  for (let i = 0; i < 150 && !it.over; i++) {
    const before = it.shots;
    const left = it.many;
    const [first] = chances(it.balls);
    const easy = first && tried(it.balls, first);
    // When there is none, anything is better than nothing.
    it.aim(easy ? easy.way : dice() * Math.PI * 2);
    it.shoot(easy ? easy.power : 0.6);
    settle(it);
    expect(it.stage).toBe('aim');
    expect(it.white.gone).toBe(false);
    expect(it.shots - before).toBe(it.news.includes('white') ? 2 : 1);
    expect(it.many).toBeLessThanOrEqual(left);
  }
  expect(it.over).toBe(true);
  // Nobody who gets help should need much more than two shots for each ball.
  expect(it.shots).toBeLessThan(40);
  expect(it.best).toBe(it.shots);
  expect(it.news).toContain('The table is empty');
  it.fresh();
  expect(it.many).toBe(15);
  expect(it.shots).toBe(0);
  expect(it.free).toBe(true);
});
