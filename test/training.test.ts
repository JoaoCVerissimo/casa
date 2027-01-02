import { describe, expect, it } from 'vitest';
import { mirrored, MUSCLES, PARTS, solve, type Muscle } from '../src/gym/coach/body';
import { lengthOf, poseAt } from '../src/gym/coach/move';
import { MOVES } from '../src/gym/coach/moves';
import { WARM_UP } from '../src/gym/coach/moves/ends';
import { BEST, every, exercise, EXERCISES, ZONES, type Group, type Id, type Zone } from '../src/gym/training/exercises';
import { choices, instead, lasts, main, MINUTES, plan, suits, type Plan, type Wish } from '../src/gym/training/session';

const minutes = Array.from({ length: (MINUTES.most - MINUTES.least) / MINUTES.step + 1 }, (_, i) => MINUTES.least + i * MINUTES.step);
const wishes: Wish[] = (Object.keys(ZONES) as Zone[]).flatMap((zone) => minutes.flatMap((m) => [
  ...[true, false].flatMap((dumbbells) => [true, false].map((impact) => ({ zone, minutes: m, dumbbells, impact }))),
  // Whoever spares their hands gets neither, and does not have to say so.
  { zone, minutes: m, dumbbells: true, impact: true, hands: false },
]));
const name = (w: Wish) => (w.hands === false ? `${w.zone} ${w.minutes} without hands` : `${w.zone} ${w.minutes} ${w.dumbbells ? 'loaded' : 'free'} ${w.impact ? 'hard' : 'soft'}`);
const GROUPS = Object.keys(BEST) as Group[];
const ids = (it: Plan) => it.blocks.flatMap((b) => b.picks.map((p) => p.id));
/** After this many workouts everything that takes turns has had one with everything else. */
const TURNS = 60;
/** Every workout there can be without a swap. Hands over what it is called as well, for whoever has to find it again. */
const everyPlan = (see: (it: Plan, wish: Wish, says: string) => void) => {
  for (const wish of wishes) for (let done = 0; done < TURNS; done++) see(plan(wish, { done }), wish, `${name(wish)}, number ${done}`);
};

describe('exercises', () => {
  it('can all be shown by the coach', () => {
    expect(Object.keys(EXERCISES).sort()).toEqual(Object.keys(MOVES).sort());
  });
  it('name muscles that exist, and train all of them', () => {
    const trained = new Set(GROUPS.flatMap(every).flatMap((id) => exercise(id).works));
    expect([...MUSCLES].filter((m) => !trained.has(m))).toEqual([]);
  });
  it('only need dumbbells where there are some', () => {
    for (const { free, easy } of Object.values(BEST)) for (const id of [...free, ...(easy?.free ?? [])]) expect(exercise(id).needs ?? [], id).not.toContain('dumbbells');
  });
  it('are easy on the joints where they should be', () => {
    for (const { easy } of Object.values(BEST)) for (const id of [...(easy?.loaded ?? []), ...(easy?.free ?? [])]) expect(suits(id, { dumbbells: true, impact: false }), id).toBe(true);
  });
  it('are about the part of the body they are listed for', () => {
    const about: Record<Exclude<Group, 'pulse'>, Muscle[]> = {
      chest: ['chest'], shoulders: ['shoulders'], triceps: ['triceps'], back: ['back'], rear: ['rear'], biceps: ['biceps'], lower: ['lower'], grip: ['forearms'],
      squat: ['quads'], lunge: ['quads'], hinge: ['hamstrings'], glutes: ['glutes'], calves: ['calves'], core: ['core'], side: ['sides'],
    };
    for (const [group, muscles] of Object.entries(about) as [Exclude<Group, 'pulse'>, Muscle[]][]) {
      const { loaded, free, easy } = BEST[group];
      for (const id of every(group)) expect(exercise(id).works.some((m) => muscles.includes(m)), `${group}: ${id}`).toBe(true);
      // What the coach takes without being asked is about that part first, and not only as well.
      for (const id of [...loaded, ...free, ...(easy?.loaded ?? []), ...(easy?.free ?? [])]) expect(muscles, `${group}: ${id}`).toContain(main(id));
    }
  });
  it('say so when a chair has to stand firm', () => {
    // Whoever only sits on it can use any chair.
    const sits: Id[] = ['concentration-curl', 'towel-curl', 'table-press', 'table-lift'];
    for (const id of Object.keys(EXERCISES) as Id[]) {
      const { needs, how } = exercise(id);
      if (needs?.includes('chair') && !sits.includes(id)) expect(how.join(' '), id).toMatch(/can’t slide|against (the|a) wall|stands firm/);
    }
  });
  it('all belong somewhere: in a workout, or before or after it', () => {
    const used = new Set<Id>(GROUPS.flatMap(every));
    for (const wish of wishes) for (const { id } of plan(wish).steps) used.add(id);
    const left = (Object.keys(EXERCISES) as Id[]).filter((id) => !used.has(id));
    // There is never enough time for this one. It stays in the list, for whoever wants it.
    expect(left).toEqual(['lunge-and-turn'].filter((id) => left.includes(id as Id)));
  });
  it('have a table, a chair or a door in the picture when they need one', () => {
    for (const [id, move] of Object.entries(MOVES)) {
      const props = (move.props ?? []).map((p) => p.kind);
      const needs = exercise(id as Id).needs ?? [];
      const kinds = { dumbbells: 'dumbbell', chair: 'bench', table: 'table', door: 'door', wall: 'wall' } as const;
      for (const [need, kind] of Object.entries(kinds)) expect(props.includes(kind), `${id}: ${need}`).toBe(needs.includes(need as never));
      expect(props.includes('towel') || props.includes('cloth'), `${id}: towel`).toBe(needs.includes('towel'));
    }
  });
});

describe('left and right', () => {
  /** Whether both sides do the same at the same time, or the same one after the other. */
  const even = (id: Id) => {
    const move = MOVES[id];
    const long = lengthOf(move);
    return Array.from({ length: 16 }, (_, i) => (i / 16) * long).every((t) => {
      const now = solve(poseAt(move, t));
      // Who turns from one side to the other does it the other way round half of the time.
      return [t, t + long / 2].some((other) => {
        const then = solve(mirrored(poseAt(move, other)));
        return PARTS.every((part) => now[part].at.distanceTo(then[part].at) < 0.12);
      });
    });
  };
  it('both get their turn in every exercise', () => {
    const only = (Object.keys(EXERCISES) as Id[]).filter((id) => !even(id) && !exercise(id).sides && !MOVES[id].alternate);
    // Here the feet or the hands go one after the other, and who begins does not matter.
    expect(only).toEqual(['hamstring-walkout', 'inchworm']);
  });
  it('are not done twice by something that changes by itself', () => {
    for (const id of Object.keys(EXERCISES) as Id[]) if (exercise(id).sides) expect(MOVES[id].alternate, id).toBeUndefined();
  });
  it('are spoken of wherever somebody has to change by themselves', () => {
    for (const id of Object.keys(EXERCISES) as Id[]) if (MOVES[id].alternate && !WARM_UP[id]) expect(exercise(id).how.join(' '), id).toMatch(/change|then the other|march|one at a time|one pulls|to the other|other arm/i);
  });
});

describe('a workout', () => {
  it('lasts exactly as long as it should', () => {
    for (const wish of wishes) expect(lasts(plan(wish).steps), name(wish)).toBe(wish.minutes * 60);
  });
  it('says when to change, for everything that has a left and a right or goes two ways round', () => {
    everyPlan(({ steps }, _, says) => {
      steps.forEach(({ id, side, back, phase, seconds }, i) => {
        const { sides, turns } = exercise(id);
        if (phase === 'ready' || phase === 'rest') return;
        expect(!!side, `${says}: ${id}`).toBe(!!sides);
        if (side === 'left') expect(steps[i + 1], `${says}: ${id}`).toMatchObject({ id, phase, side: 'right' });
        if (turns && !back) expect(steps[i + 1], `${says}: ${id}`).toMatchObject({ id, phase, back: true });
        // And nobody gets more of one than of the other.
        if (side === 'left' || (turns && !back)) expect(Math.abs(seconds - steps[i + 1]!.seconds), `${says}: ${id}`).toBeLessThanOrEqual(1);
      });
    });
  });
  it('has time to rest, but not to fall asleep', () => {
    for (const wish of wishes) {
      const { rest, work } = plan(wish);
      expect(rest, name(wish)).toBeGreaterThanOrEqual(15);
      expect(rest, name(wish)).toBeLessThanOrEqual(60);
      expect(work, name(wish)).toBeGreaterThanOrEqual(30);
    }
  });
  it('never repeats an exercise, and keeps to what was wished for', () => {
    for (const wish of wishes) {
      for (const done of [0, 1, 2, 5]) {
        const it = plan(wish, { done });
        expect(new Set(ids(it)).size, name(wish)).toBe(ids(it).length);
        for (const { id } of it.steps) expect(suits(id, wish), `${name(wish)}: ${id}`).toBe(true);
      }
    }
  });
  it('gets longer with more time, and keeps the best exercises when there is little', () => {
    for (const wish of wishes.filter((w) => w.minutes === 10)) {
      let before = ids(plan(wish));
      expect(before.length).toBe(3);
      for (const m of minutes) {
        const now = ids(plan({ ...wish, minutes: m }));
        expect(now, `${name(wish)} ${m}`).toEqual(expect.arrayContaining(before));
        before = now;
      }
      expect(before.length, name(wish)).toBe(8);
    }
  });
  it('covers the whole zone', () => {
    for (const wish of wishes.filter((w) => w.minutes >= 45)) {
      const worked = new Set(plan(wish).blocks.flatMap((b) => b.picks.flatMap((p) => [...exercise(p.id).works, ...(exercise(p.id).helps ?? [])])));
      // Nothing trains the lower arms that does not ask the hands for something.
      for (const muscle of ZONES[wish.zone].muscles) expect(worked.has(muscle), `${name(wish)}: ${muscle}`).toBe(muscle !== 'forearms' || wish.hands !== false);
    }
  });
  it('remembers what to do instead', () => {
    const wish: Wish = { zone: 'push', minutes: 20, dumbbells: false, impact: false };
    const [first] = plan(wish).blocks[0]!.picks;
    const other = instead(first!, wish)[0]!.id;
    expect(plan(wish, { swaps: { [first!.id]: other } }).blocks[0]!.picks[0]).toEqual({ id: other, first: first!.id, group: first!.group });
    // But not if it takes something that isn't there.
    expect(plan(wish, { swaps: { [first!.id]: 'floor-press' } }).blocks[0]!.picks[0]!.id).toBe(first!.id);
  });
  it('always has something else to offer', () => {
    for (const wish of wishes) for (const pick of plan(wish).blocks.flatMap((b) => b.picks)) if (choices(pick.group, wish).length > 1) expect(instead(pick, wish).length, `${name(wish)}: ${pick.id}`).toBeGreaterThan(0);
  });

  it('never has the same muscle work twice in a row, whatever takes its turn', () => {
    const bad: string[] = [];
    everyPlan(({ blocks, steps }, _, says) => {
      for (const { picks } of blocks) picks.forEach(({ id }, i) => main(picks.at(i - 1)!.id) === main(id) && bad.push(`${says}: ${picks.at(i - 1)!.id}, ${id}`));
      // From one circle to the next as well: a minute at least, for the breath and for the muscle.
      const ended = new Map<Muscle, number>();
      let at = 0;
      for (const { phase, id, seconds, side } of steps) {
        const m = main(id);
        if (phase === 'work' && side !== 'right' && at - (ended.get(m) ?? -Infinity) < 60) bad.push(`${says}: ${id} after ${at - ended.get(m)!} s`);
        at += seconds;
        if (phase === 'work') ended.set(m, at);
      }
    });
    expect(bad).toEqual([]);
  });
  it('only comes back to an exercise after two minutes, as it says next to the sources', () => {
    const bad: string[] = [];
    everyPlan(({ steps }, _, says) => {
      const ended = new Map<Id, number>();
      let at = 0;
      for (const { phase, id, seconds, side } of steps) {
        if (phase === 'work' && side !== 'right' && at - (ended.get(id) ?? -Infinity) < 120) bad.push(`${says}: ${id} after ${at - ended.get(id)!} s`);
        at += seconds;
        if (phase === 'work') ended.set(id, at);
      }
    });
    expect(bad).toEqual([]);
  });
  it('gives every part of the day enough to do, however short it is', () => {
    const parts = { push: ['chest', 'shoulders', 'triceps'], pull: ['back', 'rear', 'biceps'], legs: ['quads', 'hamstrings', 'glutes', 'core'] } as const;
    everyPlan(({ blocks }, wish, says) => {
      const sets = new Map<Muscle, number>();
      for (const { picks, rounds } of blocks) for (const { id } of picks) for (const m of exercise(id).works) sets.set(m, (sets.get(m) ?? 0) + rounds);
      for (const m of parts[wish.zone]) expect(sets.get(m) ?? 0, `${says}: ${m}`).toBeGreaterThanOrEqual(3);
      // But nobody gets anything out of a fifth exercise for the same thing.
      for (const [m, n] of sets) expect(n, `${says}: ${m}`).toBeLessThanOrEqual(16);
      if (wish.zone === 'legs' && wish.minutes >= 30) expect(sets.get('calves') ?? 0, says).toBeGreaterThanOrEqual(4);
      if (wish.zone === 'pull' && wish.minutes >= 30) expect(sets.get('lower') ?? 0, says).toBeGreaterThanOrEqual(4);
    });
  });
  it('is about what it says, and not about something else', () => {
    everyPlan((it, { zone, minutes: m }, says) => {
      const all = ids(it);
      const other = all.filter((id) => !exercise(id).works.some((muscle) => ZONES[zone].muscles.includes(muscle)));
      // As long as there is little time, all of it goes there. After that there may be something for the breath, and for the middle.
      expect(other.length, `${says}: ${other.join(', ')}`).toBeLessThanOrEqual(m <= 20 ? 0 : m < 45 ? 1 : 2);
      // Before that it gets warm where it is going to work.
      const early = it.warm.slice(0, 2).flatMap(({ id }) => [...exercise(id).works, ...(exercise(id).helps ?? [])]);
      expect(early.some((muscle) => ZONES[zone].muscles.includes(muscle)), `${says}: ${it.warm.map((w) => w.id).join(', ')}`).toBe(true);
    });
  });
  it('walks before it jumps', () => {
    everyPlan(({ warm }, _, says) => expect(exercise(warm[0]!.id).impact, `${says}: ${warm.map((w) => w.id).join(', ')}`).toBeUndefined());
  });
  it('leaves the superman to whoever asks for it', () => {
    everyPlan((it, _, says) => expect(ids(it), says).not.toContain('superman'));
    expect(choices('lower', { zone: 'pull', minutes: 30, dumbbells: true, impact: true })).toContain('superman');
  });
  it('jumps once at most, and never on legs that have just been squatting', () => {
    everyPlan((it, wish, says) => {
      const jumps = ids(it).filter((id) => exercise(id).impact);
      expect(jumps.length, `${says}: ${jumps.join(', ')}`).toBeLessThanOrEqual(wish.impact && wish.hands !== false ? 1 : 0);
      const breath = it.blocks.flatMap((b) => b.picks).find((p) => p.group === 'pulse');
      if (wish.zone === 'legs' && breath) expect(main(breath.id), says).not.toBe('quads');
    });
  });
  it('stays the same where somebody wants to get better, and changes everywhere else', () => {
    for (const wish of wishes.filter((w) => w.minutes >= 45)) {
      const all = Array.from({ length: TURNS }, (_, done) => plan(wish, { done }));
      const first = all.map((it) => it.blocks[0]!.picks[0]!.id);
      expect(new Set(first).size, name(wish)).toBe(1);
      expect(new Set(all.map((it) => ids(it).join())).size, name(wish)).toBeGreaterThan(1);
    }
    // Everything the coach would choose turns up some day, or is there to be swapped in.
    const seen = new Set<Id>();
    everyPlan((it, wish) => it.blocks.forEach((b) => b.picks.forEach((p) => [p.id, ...choices(p.group, wish)].forEach((id) => seen.add(id)))));
    expect(GROUPS.flatMap(every).filter((id) => !seen.has(id))).toEqual([]);
  });
  it('is still a good one after any swap', () => {
    const bad: string[] = [];
    for (const wish of wishes) for (const done of [0, 1, 2]) {
      for (const pick of plan(wish, { done }).blocks.flatMap((b) => b.picks)) {
        for (const { id } of instead(pick, wish)) {
          const it = plan(wish, { done, swaps: { [pick.first]: id } });
          const says = `${name(wish)}, ${id} for ${pick.first}`;
          expect(lasts(it.steps), says).toBe(wish.minutes * 60);
          expect(new Set(ids(it)).size, says).toBe(ids(it).length);
          for (const { picks } of it.blocks) picks.forEach((p, i) => main(picks.at(i - 1)!.id) === main(p.id) && bad.push(`${says}: ${picks.at(i - 1)!.id}, ${p.id}`));
        }
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });
});
