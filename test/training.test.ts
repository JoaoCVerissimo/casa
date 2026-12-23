import { describe, expect, it } from 'vitest';
import { MUSCLES } from '../src/gym/coach/body';
import { MOVES } from '../src/gym/coach/moves';
import { BEST, exercise, EXERCISES, ZONES, type Id, type Zone } from '../src/gym/training/exercises';
import { choices, instead, lasts, MINUTES, plan, suits, type Wish } from '../src/gym/training/session';

const minutes = Array.from({ length: (MINUTES.most - MINUTES.least) / MINUTES.step + 1 }, (_, i) => MINUTES.least + i * MINUTES.step);
const wishes: Wish[] = (Object.keys(ZONES) as Zone[]).flatMap((zone) => minutes.flatMap((m) => [true, false].flatMap((dumbbells) => [true, false].map((impact) => ({ zone, minutes: m, dumbbells, impact })))));
const name = (w: Wish) => `${w.zone} ${w.minutes} ${w.dumbbells ? 'loaded' : 'free'} ${w.impact ? 'hard' : 'soft'}`;

describe('exercises', () => {
  it('can all be shown by the coach', () => {
    expect(Object.keys(EXERCISES).sort()).toEqual(Object.keys(MOVES).sort());
  });
  it('name muscles that exist, and train all of them', () => {
    const trained = new Set(Object.values(BEST).flatMap((g) => [...g.loaded, ...g.free]).flatMap((id) => exercise(id).works));
    expect([...MUSCLES].filter((m) => !trained.has(m))).toEqual([]);
  });
  it('only need dumbbells where there are some', () => {
    for (const { free, easy } of Object.values(BEST)) for (const id of [...free, ...(easy?.free ?? [])]) expect(exercise(id).needs ?? [], id).not.toContain('dumbbells');
  });
  it('are easy on the joints where they should be', () => {
    for (const { easy } of Object.values(BEST)) for (const id of [...(easy?.loaded ?? []), ...(easy?.free ?? [])]) expect(suits(id, { dumbbells: true, impact: false }), id).toBe(true);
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

describe('a workout', () => {
  it('lasts exactly as long as it should', () => {
    for (const wish of wishes) expect(lasts(plan(wish).steps), name(wish)).toBe(wish.minutes * 60);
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
        const ids = it.blocks.flatMap((b) => b.picks.map((p) => p.id));
        expect(new Set(ids).size, name(wish)).toBe(ids.length);
        for (const { id } of it.steps) expect(suits(id, wish), `${name(wish)}: ${id}`).toBe(true);
      }
    }
  });
  it('gets longer with more time, and keeps the best exercises when there is little', () => {
    for (const wish of wishes.filter((w) => w.minutes === 10)) {
      const ids = (m: number) => plan({ ...wish, minutes: m }).blocks.flatMap((b) => b.picks.map((p) => p.id));
      let before = ids(10);
      expect(before.length).toBe(3);
      for (const m of minutes) {
        const now = ids(m);
        expect(now.slice(0, before.length), `${name(wish)} ${m}`).toEqual(before);
        before = now;
      }
      expect(before.length, name(wish)).toBe(8);
    }
  });
  it('covers the whole zone', () => {
    for (const wish of wishes.filter((w) => w.minutes >= 45)) {
      const worked = new Set(plan(wish).blocks.flatMap((b) => b.picks.flatMap((p) => [...exercise(p.id).works, ...(exercise(p.id).helps ?? [])])));
      for (const muscle of ZONES[wish.zone].muscles) expect(worked.has(muscle), `${name(wish)}: ${muscle}`).toBe(true);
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
});
