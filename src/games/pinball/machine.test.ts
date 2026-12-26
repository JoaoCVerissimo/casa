import { describe, expect, it } from 'vitest';
import { LANE } from './board';
import { Machine } from './machine';
import { Play } from './play';

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Somebody who is not very good at it, and whose browser is sometimes slow. */
function game(seed: number): Play {
  const random = dice(seed);
  const it = new Play();
  it.fresh();
  for (let seconds = 0; !it.score.over && seconds < 1500;) {
    const dt = 0.006 + random() * 0.03;
    seconds += dt;
    it.run(dt);
    const { ball, flippers } = it.board;
    if (it.waits) {
      if (it.pull < 0) it.plunge(true);
      else if (it.pull > 0.3 + random() * 0.7) it.plunge(false);
    }
    const near = !!ball && ball.x < LANE && ball.y < 0.22 && ball.y > 0.12 && seconds % 0.5 < 0.3;
    for (const side of [0, 1] as const) {
      const up = near && ball.x < LANE / 2 === !side;
      if (flippers[side]!.held !== up) it.flip(side, up);
    }
    if (random() < 0.002) it.push(random() < 0.5 ? 0 : 1);
    // Somebody rings the bell.
    if (random() < 0.0004) {
      it.rest();
      it.flip(0, true);
      it.flip(0, false);
    }
  }
  expect(it.score.over).toBe(true);
  return it;
}

describe('a game on the pinball machine', () => {
  it('can be played again from the list of what somebody did, and ends with the same points', { timeout: 60_000 }, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const it = game(seed);
      expect(it.score.points).toBeGreaterThan(0);
      expect(Machine.replayed([...it.log]), `game ${seed}`).toBe(it.score.points);
      // The next one begins on the same machine, and does not remember anything of it.
      it.fresh();
      expect(it.log).toEqual([]);
    }
  });

  it('is not believed if somebody has changed the list', { timeout: 60_000 }, () => {
    const it = game(3);
    const log = [...it.log];
    const { points } = it.score;
    const first = log.findIndex((e) => e.includes('P'));
    expect(Machine.replayed([])).toBeNull();
    // There are balls left, and nobody has played them.
    expect(Machine.replayed(log.slice(0, first + 1))).toBeNull();
    // A push at the very beginning, and everything after it is a different game.
    expect(Machine.replayed(['0K1', ...log])).not.toBe(points);
    // Something that somebody did when it was over already.
    expect(Machine.replayed([...log, 'zzzzA'])).toBeNull();
    for (const bad of ['', 'x', '0P', '0Pzzzzz', '1E', '0K-zzzz', 'zzzzzzzA', '-1A']) expect(Machine.replayed(log.map((e, i) => (i === first ? bad : e))), bad).toBeNull();
    // Pulling harder than anybody can, or before there is a ball.
    expect(Machine.replayed([`0P${(30_000).toString(36)}`])).toBeNull();
    expect(Machine.replayed(['0A', '0P9lc', '0P9lc'])).toBeNull();
  });

  it('comes to an end, whatever somebody sends', { timeout: 60_000 }, () => {
    const began = performance.now();
    expect(Machine.replayed(['zzzzzA', 'zzzzzB', 'zzzzzA'])).toBeNull();
    expect(performance.now() - began).toBeLessThan(10_000);
  });
});
