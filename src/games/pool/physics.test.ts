import { describe, expect, it } from 'vitest';
import { aimed, BALL, ball, BED, type Ball, type Event, FASTEST, HEAD, rack, returned, STEP, step, strike } from './physics';

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Until nothing moves any more. Says how long that took, and what happened. */
function rest(balls: Ball[]): { seconds: number; events: Event[] } {
  const events: Event[] = [];
  let n = 0;
  while (step(balls, (e) => events.push(e))) if (++n * STEP > 60) throw new Error('It never ends');
  return { seconds: n * STEP, events };
}
const energy = (balls: readonly Ball[]) => balls.reduce((sum, b) => sum + (b.vx ** 2 + b.vy ** 2) / 2 + 0.2 * BALL ** 2 * (b.wx ** 2 + b.wy ** 2 + b.wz ** 2), 0);

describe('a ball on its own', () => {
  it('slides first, and rolls with five sevenths of its speed', () => {
    // Anybody can work that out: what the cloth takes from its speed it gives to its roll.
    const b = ball(0, -1, 0);
    b.vx = 1;
    while (Math.abs(b.vx - BALL * b.wy) > 1e-3) step([b]);
    expect(b.vx).toBeCloseTo(5 / 7, 2);
  });

  it('rolls as far as the cloth lets it', () => {
    const b = ball(0, -1, 0);
    b.vx = 0.5;
    b.wy = 0.5 / BALL;
    rest([b]);
    // v² / 2a
    expect(b.x).toBeCloseTo(-1 + 0.25 / (2 * 0.0105 * 9.81), 1);
    expect(b.y).toBe(0);
  });

  it('comes back from a cushion at the angle it went in, but slower', () => {
    const b = ball(0, 0, 0);
    Object.assign(b, { vx: 1, vy: 1, wy: 1 / BALL, wx: -1 / BALL });
    while (b.vy > 0) step([b]);
    expect(b.vx).toBeGreaterThan(0);
    expect(-b.vy).toBeGreaterThan(0.6);
    expect(-b.vy).toBeLessThan(0.9);
  });

  it('turns off to the side at a cushion if it spins', () => {
    const way = (side: number) => {
      const b = ball(0, 0.5, -0.3);
      strike(b, { way: Math.PI / 2, power: 0.4, side, high: 0 });
      while (b.vy > 0) step([b]);
      return b.vx;
    };
    expect(way(0)).toBeCloseTo(0, 6);
    expect(way(0.8)).toBeCloseTo(-way(-0.8), 6);
    expect(Math.abs(way(0.8))).toBeGreaterThan(0.1);
  });
});

describe('two balls', () => {
  const after = (high: number) => {
    const [white, red] = [ball(0, -0.6, 0), ball(1, 0, 0)];
    strike(white, { way: 0, power: 0.5, side: 0, high });
    let hit = false;
    while (!hit) step([white, red], () => (hit = true));
    const at = white.x;
    expect(red.vx).toBeGreaterThan(white.vx * 5);
    for (let i = 0; i < 900; i++) step([white, red]);
    return white.x - at;
  };
  it('the first one follows, stops or comes back, by where somebody has hit it', () => {
    expect(after(0.9)).toBeGreaterThan(0.15);
    expect(after(-0.9)).toBeLessThan(-0.15);
  });

  it('go apart at a right angle, if neither of them rolls yet', () => {
    const [a, b] = [ball(0, -0.2, 0), ball(1, 0, BALL)];
    a.vx = 3;
    let hit = false;
    while (!hit) step([a, b], () => (hit = true));
    const cos = (a.vx * b.vx + a.vy * b.vy) / Math.hypot(a.vx, a.vy) / Math.hypot(b.vx, b.vy);
    expect(Math.abs(Math.acos(cos) * (180 / Math.PI) - 90)).toBeLessThan(6);
  });
});

describe('the whole table', () => {
  it('never gets more out of a shot than somebody has put in', () => {
    const balls = rack(dice(3));
    strike(balls[0]!, { way: 0.01, power: 1, side: 0, high: 0.1 });
    let last = energy(balls);
    for (let i = 0; i < 9000; i++) {
      step(balls);
      const now = energy(balls);
      expect(now).toBeLessThanOrEqual(last * (1 + 1e-9) + 1e-12);
      last = now;
    }
  });

  it('keeps every ball on it, or in a pocket, however hard somebody plays', () => {
    let pots = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const random = dice(seed);
      const balls = rack(random);
      for (let shot = 0; shot < 4; shot++) {
        strike(balls[0]!, { way: shot ? random() * 7 : (random() - 0.5) * 0.1, power: 0.5 + random() / 2, side: random() * 2 - 1, high: random() * 2 - 1 });
        const { seconds, events } = rest(balls);
        expect(seconds).toBeLessThan(30);
        pots += events.filter((e) => e.sort === 'pot').length;
        if (balls[0]!.gone) returned(balls);
        for (const b of balls) {
          if (b.gone) continue;
          expect(Math.abs(b.x), `${seed}`).toBeLessThan(BED.long / 2 + 0.03);
          expect(Math.abs(b.y), `${seed}`).toBeLessThan(BED.wide / 2 + 0.03);
          for (const c of balls) if (c !== b && !c.gone) expect(Math.hypot(b.x - c.x, b.y - c.y)).toBeGreaterThan(2 * BALL - 0.0005);
        }
      }
    }
    expect(pots).toBeGreaterThan(20);
  });

  it('goes the same way every time', () => {
    const play = () => {
      const balls = rack(dice(9));
      strike(balls[0]!, { way: 0.02, power: 0.9, side: 0.2, high: 0 });
      rest(balls);
      return balls;
    };
    expect(play()).toEqual(play());
  });
});

it('lets a ball fall into every pocket, and not roll past the ones at the side', () => {
  for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [0, -1]] as const) {
    const [to, from] = [[(x * BED.long) / 2, (y * BED.wide) / 2], [x * 0.7, 0]];
    const b = ball(0, from[0]!, from[1]!);
    const way = Math.atan2(to[1]! - from[1]!, to[0]! - from[0]!);
    strike(b, { way, power: 0.35, side: 0, high: 0.2 });
    rest([b]);
    expect(b.gone, `${x}, ${y}`).toBe(true);
  }
  // Along the cushion, right past the one in the middle, and into the corner.
  const b = ball(0, -0.8, BED.wide / 2 - BALL - 0.001);
  strike(b, { way: 0, power: 0.45, side: 0, high: 0 });
  const { events } = rest([b]);
  expect(events.filter((e) => e.sort === 'pot')).toEqual([expect.objectContaining({ pocket: 1 + 3 })]);
});

it('knows what somebody aims at', () => {
  const balls = [ball(0, -0.5, 0), ball(1, 0.5, 0), ball(2, 0.2, 0.4)];
  expect(aimed(balls, 0)).toMatchObject({ on: { id: 1 } });
  expect(aimed(balls, 0).x).toBeCloseTo(0.5 - 2 * BALL, 9);
  expect(aimed(balls, Math.PI)).toMatchObject({ on: null, x: -BED.long / 2 + BALL });
});

it('puts the white ball back where there is room', () => {
  const balls = [ball(0, 0, 0), ball(1, HEAD[0] + 0.01, HEAD[1])];
  balls[0]!.gone = true;
  returned(balls);
  expect(balls[0]!.gone).toBe(false);
  expect(Math.hypot(balls[0]!.x - balls[1]!.x, balls[0]!.y - balls[1]!.y)).toBeGreaterThan(2 * BALL);
  expect(FASTEST).toBeLessThan(10);
});
