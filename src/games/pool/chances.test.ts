import { expect, test } from 'vitest';
import { chances, tried } from './chances';
import { ball, BED, rack, step, strike } from './physics';

test('What it says is easy goes in nearly every time, and it never points at a ball that somebody else is in front of.', () => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let [all, went] = [0, 0];
  for (let i = 0; i < 60; i++) {
    const balls = [0, 1, 2, 3].map((id) => ball(id, (random() - 0.5) * (BED.long - 0.3), (random() - 0.5) * (BED.wide - 0.3)));
    if (balls.some((a, k) => balls.some((b, j) => j < k && Math.hypot(a.x - b.x, a.y - b.y) < 0.08))) continue;
    const [first] = chances(balls);
    if (!first || first.hard > 1.6) continue;
    all++;
    strike(balls[0]!, { ...tried(balls, first), side: 0, high: 0 });
    for (let n = 0; n < 20_000 && step(balls); n++);
    if (balls[first.ball]!.gone) went++;
  }
  expect(all).toBeGreaterThan(20);
  expect(went / all).toBeGreaterThan(0.95);

  const row = [ball(0, -0.5, 0), ball(1, 0, 0), ball(2, 0.25, 0.02)];
  expect(chances(row).every((c) => c.ball !== 2)).toBe(true);
  // Before the break, everybody is in everybody's way.
  expect(chances(rack(() => 0.5)).filter((c) => c.hard < 1)).toHaveLength(0);
});
