import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { pointOn, SIZE, solve, type Joint } from '../src/gym/coach/body';
import { BENCH, lengthOf, poseAt, TABLE } from '../src/gym/coach/move';
import { MOVES } from '../src/gym/coach/moves';
import { BEST, exercise, EXERCISES, ZONES, type Group, type Id, type Zone } from '../src/gym/training/exercises';
import { choices, instead, MINUTES, plan, type Wish } from '../src/gym/training/session';

const all = Object.keys(EXERCISES) as Id[];
const spares = all.filter((id) => exercise(id).hands);
const down = ({ turn }: Joint) => new Vector3(0, -1, 0).applyQuaternion(turn);

/** Somebody sits on their heels here, or lies on their side. A hand on the floor only lies there as well, and carries nothing. */
const REST: readonly Id[] = ['shell', 'open-book'];

/** What a hand has to put up with in an exercise, at any moment of it: whatever is bad for one that needs a rest. */
function burdens(id: Id): string[] {
  const move = MOVES[id];
  const found = new Set<string>();
  for (const p of move.props ?? []) {
    if (p.kind === 'dumbbell') found.add('holds a weight');
    if (p.kind === 'towel') found.add('pulls on a towel');
    if (p.kind === 'cloth') found.add('leans on a cloth');
  }
  const long = lengthOf(move) * (move.alternate ? 2 : 1);
  for (let i = 0; i < 40; i++) {
    const pose = poseAt(move, (i / 40) * long);
    const body = solve(pose);
    for (const [k, s] of [[0, 'L'], [1, 'R']] as const) {
      const arm = pose.arms[k];
      if ('grip' in arm && arm.grip! > 0.4) found.add('makes a fist');
      if (down(body[`fore${s}`]).angleTo(down(body[`hand${s}`])) > (35 * Math.PI) / 180) found.add('bends the wrist');
      const [elbow, palm] = [body[`fore${s}`].at, pointOn(body[`hand${s}`], 0, -SIZE.palm, 0)];
      // On whatever there is: the floor, a chair, a table, or the wall. If the elbow is not there as well, then the hand carries it alone.
      const near = (on: (at: Vector3) => number) => Math.abs(on(palm)) < 0.07 && on(elbow) > 0.15;
      const inside = (z: number, deep: number) => Math.abs(palm.z - z) < deep / 2 + 0.05;
      if (near((at) => at.y) && !REST.includes(id)) found.add('leans on the floor');
      for (const p of move.props ?? []) {
        if (p.kind === 'bench' && inside(p.at[1], BENCH.deep) && near((at) => at.y - BENCH.high)) found.add('leans on a chair');
        if (p.kind === 'table' && inside(p.at[1], TABLE.deep) && near((at) => at.y - TABLE.high)) found.add('leans on a table');
        if (p.kind === 'wall' && near((at) => at.z - p.z)) found.add('leans on the wall');
      }
    }
  }
  return [...found];
}

describe('exercises for hands that need a rest', () => {
  it('ask nothing of them, at any moment', () => {
    expect(spares.length).toBeGreaterThan(45);
    for (const id of spares) expect(burdens(id), id).toEqual([]);
  });
  it('can be told from the others, or the one above would not mean anything', () => {
    expect(burdens('push-up')).toEqual(expect.arrayContaining(['leans on the floor', 'bends the wrist']));
    expect(burdens('bench-push-up')).toContain('leans on a chair');
    expect(burdens('chair-dip')).toContain('leans on a chair');
    expect(burdens('curl')).toContain('holds a weight');
    expect(burdens('towel-row')).toContain('pulls on a towel');
    expect(burdens('table-row')).toContain('makes a fist');
    for (const id of ['cat-cow', 'bird-dog', 'slow-climbers', 'pike-hold', 'shoulder-taps', 'inchworm', 'plank-up-down', 'burpee'] as const) expect(burdens(id), id).toContain('bends the wrist');
    expect(burdens('cobra')).toContain('leans on the floor');
  });
  it('are all there are: of every other one somebody knows why it is not', () => {
    const others = all.filter((id) => !exercise(id).hands && !exercise(id).impact && !burdens(id).length);
    // One leg and nothing to hold on to ends on the hands sooner or later, and the other one pulls them together behind the back.
    expect(others).toEqual(['one-leg-deadlift', 'chest-opener']);
  });
  it('have no jumps in them, because whoever falls lands on the hands', () => {
    for (const id of spares) expect(exercise(id).impact, id).toBeUndefined();
  });
  it('never tell anybody to hold on to something', () => {
    for (const id of spares) {
      const { how, care = '', hands } = exercise(id);
      expect([...how, care].join(' '), id).not.toMatch(/hold on|hands? on (a|the) (floor|chair|wall|edge)|fist/i);
      expect(hands!.length, id).toBeLessThan(100);
    }
  });
});

describe('a workout for hands that need a rest', () => {
  const minutes = Array.from({ length: (MINUTES.most - MINUTES.least) / MINUTES.step + 1 }, (_, i) => MINUTES.least + i * MINUTES.step);
  const wishes = (Object.keys(ZONES) as Zone[]).flatMap((zone) => minutes.map((m): Wish => ({ zone, minutes: m, dumbbells: true, impact: true, hands: false })));

  it('has nothing in it that they would have to do, whatever somebody swaps', () => {
    for (const wish of wishes) for (let done = 0; done < 24; done++) {
      const it = plan(wish, { done });
      for (const { id } of it.steps) expect(exercise(id).hands, `${wish.zone} ${wish.minutes}, number ${done}: ${id}`).toBeTruthy();
      for (const pick of it.blocks.flatMap((b) => b.picks)) for (const { id } of instead(pick, wish)) expect(exercise(id).hands, id).toBeTruthy();
    }
  });
  it('does not take over what somebody has swapped in when theirs were fine', () => {
    for (const [first, other] of [['dead-bug', 'slow-climbers'], ['squat', 'goblet-squat'], ['dolphin', 'pike-push-up']] as const) {
      const it = plan({ zone: first === 'dolphin' ? 'push' : 'legs', minutes: 45, dumbbells: true, impact: true, hands: false }, { swaps: { [first]: other } });
      expect(it.steps.map((s) => s.id), first).not.toContain(other);
    }
  });
  it('needs no dumbbells, even if there are some', () => {
    for (const wish of wishes) {
      const it = plan(wish);
      expect(it.wish).toMatchObject({ dumbbells: false, impact: false, hands: false });
      for (const { id } of it.steps) expect(exercise(id).needs ?? [], id).not.toContain('dumbbells');
    }
  });
  it('leaves everybody else alone', () => {
    for (const wish of wishes) {
      const { hands: _, ...usual } = wish;
      expect(plan({ ...usual, hands: true }).blocks).toEqual(plan(usual).blocks);
      for (const { id } of plan(usual).steps) expect(['squeeze-and-lift', 'arm-over', 'arm-under', 'table-lift', 'shell'], id).not.toContain(id);
    }
  });
  it('has something for every part that does not need a grip', () => {
    for (const group of Object.keys(BEST) as Group[]) {
      const some = choices(group, { zone: 'push', minutes: 30, dumbbells: true, impact: true, hands: false });
      expect(some.length > 0, group).toBe(!['grip', 'pulse'].includes(group));
    }
  });
});
