import { describe, expect, it } from 'vitest';
import { Clock, cues } from '../src/gym/training/clock';
import { daysAgo, due, load, merge, monday, read, thisWeek, type Entry } from '../src/gym/training/diary';
import { lasts, plan } from '../src/gym/training/session';

const wish = { zone: 'push', minutes: 20, dumbbells: true, impact: false } as const;

describe('the clock', () => {
  const at = (steps = plan(wish).steps, start = 0) => {
    const time = { now: 100 };
    return { time, clock: new Clock(steps, () => time.now, start) };
  };

  it('goes through every step, and ends when it should', () => {
    const { time, clock } = at();
    expect(clock.long).toBe(20 * 60);
    clock.start();
    const seen = new Set<number>();
    for (; !clock.over; time.now += 0.37) seen.add(clock.index);
    expect(seen.size).toBe(clock.steps.length);
    expect(time.now - 100).toBeGreaterThanOrEqual(1200);
    expect(time.now - 100).toBeLessThan(1200.4);
  });

  it('does not fall behind when nobody looks at it for a while', () => {
    const { time, clock } = at();
    clock.start();
    time.now += 617.25;
    expect(clock.at).toBeCloseTo(617.25);
    expect(clock.starts[clock.index]!).toBeLessThanOrEqual(617.25);
    expect(clock.starts[clock.index + 1]!).toBeGreaterThan(617.25);
  });

  it('stands still while it is stopped', () => {
    const { time, clock } = at();
    clock.start();
    time.now += 30;
    clock.stop();
    time.now += 500;
    expect(clock.at).toBeCloseTo(30);
    clock.start();
    time.now += 4;
    expect(clock.at).toBeCloseTo(34);
  });

  it('skips ahead, and goes back', () => {
    const { time, clock } = at();
    clock.start();
    time.now += 4;
    clock.skip();
    expect(clock.index).toBe(1);
    expect(clock.left).toBeCloseTo(clock.step.seconds);
    time.now += 10;
    clock.back();
    expect(clock.index).toBe(1);
    expect(clock.left).toBeCloseTo(clock.step.seconds);
    time.now += 1;
    clock.back();
    expect(clock.index).toBe(0);
    for (let i = 0; i < 200; i++) clock.skip();
    expect(clock.over).toBe(true);
  });
});

describe('what there is to hear', () => {
  const clock = new Clock(plan(wish).steps, () => 0);
  const all = cues(clock, 0, clock.long + 1);

  it('is something on every second but the first', () => {
    expect(all.map((c) => c.at)).toEqual(Array.from({ length: clock.long }, (_, i) => i + 1));
  });

  it('is the same, however it is cut into pieces', () => {
    const pieces = [];
    for (let t = 0; t <= clock.long; t += 1.7) pieces.push(...cues(clock, t, t + 1.7));
    expect(pieces).toEqual(all);
  });

  it('goes up into the work and down into the rest', () => {
    const heard = new Map(all.map((c) => [c.at, c.cue]));
    clock.steps.forEach((s, i) => {
      if (!i) return;
      const cue = heard.get(clock.starts[i]!);
      if (s.phase === 'rest') expect(cue).toBe('rest');
      else if (s.phase === 'work') expect(cue).toBe(clock.steps[i - 1]!.phase === 'rest' ? 'go' : 'side');
      else expect(['go', 'next', 'side']).toContain(cue);
      for (const k of [1, 2, 3]) expect(heard.get(clock.starts[i]! - k)).toBe('soon');
    });
    expect(heard.get(clock.long)).toBe('end');
  });
});

describe('the diary', () => {
  const now = new Date(2026, 11, 23, 20, 0);
  const entry = (days: number, zone: Entry['zone'], sets: Entry['sets'] = { 'push-up': 4 }): Entry => ({ at: new Date(+now - days * 86_400_000).toISOString(), zone, minutes: 30, planned: 30, sets });

  it('knows what is due', () => {
    expect(due([])).toBe('push');
    expect(due([entry(1, 'push')])).toBe('pull');
    expect(due([entry(9, 'legs'), entry(5, 'push'), entry(3, 'pull')])).toBe('legs');
    expect(due([entry(9, 'legs'), entry(5, 'push'), entry(3, 'pull'), entry(1, 'legs')])).toBe('push');
  });

  it('counts sets in the last seven days, and half of them for what only helps', () => {
    const sums = load([entry(8, 'push'), entry(2, 'push'), entry(0, 'push', { 'push-up': 3, 'side-raise': 2 })], now);
    expect(sums.chest).toBe(7);
    expect(sums.triceps).toBe(3.5);
    expect(sums.shoulders).toBe(5.5);
    expect(sums.calves).toBeUndefined();
  });

  it('begins its weeks on a Monday', () => {
    expect(monday(now).getDay()).toBe(1);
    expect(thisWeek([entry(3, 'push'), entry(1, 'pull'), entry(0, 'legs')], now)).toHaveLength(2);
    expect(daysAgo(new Date(2026, 11, 22, 23, 59).toISOString(), now)).toBe(1);
    expect(daysAgo(new Date(2026, 11, 23, 0, 1).toISOString(), now)).toBe(0);
  });

  it('reads what it wrote, and nothing else', () => {
    const all = [entry(3, 'push'), entry(1, 'pull')];
    expect(read(JSON.stringify(all))).toEqual(all);
    expect(read(null)).toEqual([]);
    expect(read('{')).toEqual([]);
    expect(read('[1, null, {"at":"x"}, {"at":"2026-01-01","zone":"arms","minutes":3,"sets":{}}]')).toEqual([]);
    expect(read(JSON.stringify([{ ...entry(1, 'push'), sets: { 'push-up': 2, dance: 3 } }]))[0]!.sets).toEqual({ 'push-up': 2 });
    expect(merge(all, [entry(3, 'push'), entry(2, 'legs')])).toHaveLength(3);
  });
});

it('adds up', () => expect(lasts(plan(wish).steps)).toBe(1200));
