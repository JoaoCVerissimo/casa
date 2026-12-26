import { describe, expect, it } from 'vitest';
import { ARCH, board, LANE, SIZE, START } from './board';
import { type Board, type Event, R, STEP } from './physics';

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Plays one ball. `hold` says for each flipper whether somebody presses it. Null if it is still on the board at the end. */
function play(it: Board, speed: number, hold: (it: Board, t: number) => [boolean, boolean], most = 90): { seconds: number | null; events: Event[] } {
  const events: Event[] = [];
  it.put(...START);
  it.ball!.vy = speed;
  for (let n = 0; n * STEP < most; n++) {
    const [left, right] = hold(it, n * STEP);
    it.flippers[0]!.held = left;
    it.flippers[1]!.held = right;
    it.step((e) => events.push(e));
    const { ball } = it;
    if (!ball) return { seconds: n * STEP, events };
    const outside = ball.x < 0 || ball.x > SIZE.wide || Math.hypot(Math.max(0, ball.y - ARCH.y), ball.y > ARCH.y ? ball.x - ARCH.x : 0) > ARCH.r;
    if (outside || !Number.isFinite(ball.x + ball.y)) throw new Error(`Outside at ${ball.x}, ${ball.y} after ${n * STEP}`);
  }
  return { seconds: null, events };
}
/** Hits whatever comes near, the way somebody plays who is not very good at it. */
const beginner = (random: () => number) => {
  let until = [0, 0];
  return (it: Board, t: number): [boolean, boolean] => {
    const { ball } = it;
    it.flippers.forEach((f, i) => {
      const near = ball && Math.hypot(ball.x - f.at[0] - Math.cos(f.rest) * 0.045, ball.y - f.at[1] - Math.sin(f.rest) * 0.045) < 0.042;
      if (near && t > until[i]! + 0.25 && random() < 0.01) until[i] = t + 0.18;
    });
    return [t < until[0]!, t < until[1]!];
  };
};
const nobody = (): [boolean, boolean] => [false, false];

describe('a ball', () => {
  it('waits in its lane until somebody plays it', () => {
    const it = board();
    it.put(...START);
    for (let i = 0; i < 10_000; i++) it.step(() => {});
    expect(it.ball!.x).toBeGreaterThan(LANE);
    expect(it.ball!.y).toBeLessThan(START[1]! + 0.01);
    expect(Math.abs(it.ball!.vy)).toBeLessThan(0.01);
  });

  it('gets out onto the board if somebody pulls hard enough, and comes back if not', () => {
    const top = (speed: number) => {
      const it = board();
      it.put(...START);
      it.ball!.vy = speed;
      for (let i = 0; i < 3 / STEP && it.ball; i++) it.step(() => {});
      return !it.ball || it.ball.x < LANE;
    };
    expect(top(0.6)).toBe(false);
    for (const speed of [1.3, 1.5, 1.8, 2.1, 2.4]) expect(top(speed), `${speed}`).toBe(true);
  });

  it('always comes down again, and never gets through a wall', () => {
    const random = dice(4);
    for (let i = 0; i < 30; i++) {
      const { seconds } = play(board(), 1.3 + random(), nobody);
      expect(seconds, `ball ${i}`).not.toBeNull();
    }
  });

  it('never gets through a wall or a flipper when somebody hits it either', () => {
    const random = dice(11);
    let [hits, long] = [0, 0];
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const { seconds, events } = play(board(), 1.3 + random(), beginner(random), 60);
      for (const e of events) if ('id' in e) seen.add(e.id);
      hits += events.filter((e) => e.sort === 'hit').length;
      long += seconds ?? 60;
    }
    // A ball should be worth playing: not gone at once, and not there for ever.
    expect(long / 30).toBeGreaterThan(9);
    expect(long / 30).toBeLessThan(50);
    expect(hits / 30).toBeGreaterThan(8);
    // And there is nothing on the board that it never gets to.
    expect([...seen].sort()).toEqual(['bumper 0', 'bumper 1', 'bumper 2', 'lane 0', 'lane 1', 'lane 2', 'letter 0', 'letter 1', 'letter 2', 'letter 3', 'letter 4', 'letter 5', 'sling', 'spinner', 'star', 'view']);
  });
});

it('a flipper sends the ball up the board', () => {
  const it = board();
  const f = it.flippers[0]!;
  it.put(f.at[0] + Math.cos(f.rest) * 0.05, f.at[1] + Math.sin(f.rest) * 0.05 + R + 0.012);
  let high = 0;
  for (let i = 0; i < 1.2 / STEP; i++) {
    f.held = i * STEP > 0.03 && i * STEP < 0.3;
    it.step(() => {});
    high = Math.max(high, it.ball?.y ?? 0);
  }
  expect(high).toBeGreaterThan(0.6);
});

it('is the same on both sides, apart from what is meant to be different', () => {
  const [a, b] = board().flippers as [Board['flippers'][number], Board['flippers'][number]];
  expect(a.at[0] + b.at[0]).toBeCloseTo(LANE, 9);
  expect(a.at[1]).toBe(b.at[1]);
  // Between the two, a ball fits through, but only just.
  const gap = b.at[0] - a.at[0] - 2 * (Math.cos(a.rest) * a.long + a.thick[1]);
  expect(gap).toBeGreaterThan(2 * R);
  expect(gap).toBeLessThan(4 * R);
});
