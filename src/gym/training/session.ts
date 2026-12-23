/**
 * Makes a workout out of a wish: which part of the body, how many minutes, what there is to lift, and
 * whether it may shake. It lasts exactly as long as it was asked to.
 *
 * How it chooses: one exercise for each part first, the best one there is, and only then a second one.
 * So little time means fewer exercises, never worse ones. They are done in circles, so that one part
 * rests while the next one works, which takes about half the time and builds as much.
 */
import { BEST, exercise, type Group, type Id, type Zone } from './exercises.ts';

export interface Wish {
  zone: Zone;
  /** 10 to 60, in steps of 5. */
  minutes: number;
  dumbbells: boolean;
  /** Without it there are no jumps, and nothing that is rough on loose joints. */
  impact: boolean;
}

/** What it remembers from before: how often this zone was done, and what to do instead of what. */
export interface Habits {
  done?: number;
  swaps?: Partial<Record<Id, Id>>;
}

export interface Pick {
  id: Id;
  group: Group;
  /** What would be here without a swap. */
  first: Id;
}

export interface Plan {
  wish: Wish;
  /** Done one circle after the other. */
  blocks: { picks: Pick[]; rounds: number }[];
  warm: { id: Id; seconds: number }[];
  cool: { id: Id; seconds: number }[];
  /** Seconds. For exercises with two sides, `side` is for each. */
  work: number;
  side: number;
  rest: number;
  steps: Step[];
}

export type Phase = 'ready' | 'warm' | 'work' | 'rest' | 'cool';
export interface Step {
  phase: Phase;
  seconds: number;
  /** What to do, or what comes next. */
  id: Id;
  side?: 'left' | 'right';
  /** Where in the workout it is. Counted from 0. */
  block?: number;
  round?: number;
  place?: number;
}

export const MINUTES = { least: 10, most: 60, step: 5 } as const;
/** How long there is to put the phone down. */
export const READY = 10;
/** Between two circles there is time for some water. */
const WATER = 30;

const SHAPES: Record<number, { picks: number; rounds: number; warm: number; cool: number; work: number }> = {
  10: { picks: 3, rounds: 3, warm: 60, cool: 0, work: 40 },
  15: { picks: 4, rounds: 3, warm: 90, cool: 0, work: 40 },
  20: { picks: 4, rounds: 4, warm: 120, cool: 60, work: 40 },
  25: { picks: 5, rounds: 4, warm: 150, cool: 60, work: 40 },
  30: { picks: 6, rounds: 4, warm: 150, cool: 90, work: 40 },
  35: { picks: 6, rounds: 4, warm: 180, cool: 120, work: 40 },
  40: { picks: 7, rounds: 4, warm: 210, cool: 120, work: 40 },
  45: { picks: 8, rounds: 4, warm: 240, cool: 150, work: 40 },
  50: { picks: 8, rounds: 4, warm: 240, cool: 180, work: 45 },
  55: { picks: 8, rounds: 4, warm: 270, cool: 210, work: 45 },
  60: { picks: 8, rounds: 4, warm: 300, cool: 240, work: 45 },
};

/** What each day is made of, the most important first. */
const ORDER: Record<Zone, { soft: readonly Group[]; hard: readonly Group[] }> = {
  push: {
    soft: ['chest', 'shoulders', 'triceps', 'chest', 'shoulders', 'triceps', 'core', 'chest'],
    hard: ['chest', 'shoulders', 'triceps', 'pulse', 'chest', 'shoulders', 'triceps', 'core'],
  },
  pull: {
    soft: ['back', 'rear', 'biceps', 'back', 'lower', 'biceps', 'grip', 'back'],
    hard: ['back', 'rear', 'biceps', 'pulse', 'back', 'lower', 'biceps', 'grip'],
  },
  legs: {
    soft: ['squat', 'hinge', 'core', 'lunge', 'side', 'glutes', 'calves', 'core'],
    hard: ['squat', 'hinge', 'core', 'pulse', 'lunge', 'side', 'glutes', 'calves'],
  },
};
/** Where to look when a part has nothing left to choose from. */
const ELSE: Record<Group, Group> = {
  chest: 'shoulders', shoulders: 'chest', triceps: 'chest', back: 'rear', rear: 'back', biceps: 'back', lower: 'core', grip: 'rear',
  squat: 'lunge', hinge: 'glutes', lunge: 'squat', glutes: 'hinge', calves: 'glutes', core: 'side', side: 'core', pulse: 'core',
};

const WARM: Record<Zone, readonly Id[]> = {
  push: ['jumping-jacks', 'step-jacks', 'arm-circles', 'inchworm', 'cat-cow', 'squat-and-reach', 'march', 'good-morning'],
  pull: ['jumping-jacks', 'march', 'arm-circles', 'good-morning', 'cat-cow', 'step-jacks', 'squat-and-reach', 'inchworm'],
  legs: ['jumping-jacks', 'march', 'squat-and-reach', 'good-morning', 'lunge-and-turn', 'cat-cow', 'step-jacks', 'arm-circles'],
};
const COOL: Record<Zone, readonly Id[]> = {
  push: ['chest-opener', 'arm-across', 'child', 'cobra', 'side-bend', 'cat-cow'],
  pull: ['child', 'arm-across', 'side-bend', 'forward-fold', 'cat-cow'],
  legs: ['hip-stretch', 'figure-four', 'thigh-stretch', 'forward-fold', 'child', 'side-bend', 'cat-cow'],
};

/** Whether somebody with this wish can do it. */
export const suits = (id: Id, { dumbbells, impact }: { dumbbells: boolean; impact: boolean }): boolean => {
  const it = exercise(id);
  return (dumbbells || !it.needs?.includes('dumbbells')) && (impact || !(it.impact || it.rough));
};

/** Everything that would do for a part of the body, best first. */
export function choices(group: Group, wish: Wish): Id[] {
  const it = BEST[group];
  const order = (!wish.impact && it.easy) || it;
  return (wish.dumbbells ? order.loaded : order.free).filter((id) => suits(id, wish));
}

function pick(wish: Wish, many: number, { done = 0, swaps = {} }: Habits): Pick[] {
  const picks: Pick[] = [];
  const seen = new Map<Group, number>();
  const has = (id: Id) => picks.some((p) => p.id === id || p.first === id);
  for (const wanted of ORDER[wish.zone][wish.impact ? 'hard' : 'soft'].slice(0, many)) {
    let group = wanted;
    let left = choices(group, wish).filter((id) => !has(id));
    for (let tries = 0; !left.length && tries < 3; tries++) {
      group = ELSE[group];
      left = choices(group, wish).filter((id) => !has(id));
    }
    if (!left.length) continue;
    const before = seen.get(group) ?? 0;
    seen.set(group, before + 1);
    // The first one for each part is always the best there is. The others take turns, so that no two weeks are the same.
    const first = left[before || group === 'pulse' ? done % left.length : 0]!;
    const other = swaps[first];
    picks.push({ id: other && suits(other, wish) && !has(other) ? other : first, group, first });
  }
  return picks;
}

const share = (ids: readonly Id[], seconds: number, each: number, wish: Wish, last?: Id) => {
  if (!seconds) return [];
  const fit = ids.filter((id) => suits(id, wish));
  const many = Math.min(fit.length + (last ? 1 : 0), Math.max(1, Math.round(seconds / each)));
  const chosen = [...fit.slice(0, last ? many - 1 : many), ...(last ? [last] : [])];
  const long = Math.floor(seconds / chosen.length);
  return chosen.map((id, i) => ({ id, seconds: long + (i < seconds - long * chosen.length ? 1 : 0) }));
};

export function plan(wish: Wish, habits: Habits = {}): Plan {
  const minutes = Math.min(MINUTES.most, Math.max(MINUTES.least, Math.round(wish.minutes / MINUTES.step) * MINUTES.step));
  const shape = SHAPES[minutes]!;
  const picks = pick(wish, shape.picks, habits);
  const half = picks.length > 5 ? Math.ceil(picks.length / 2) : picks.length;
  const blocks = [picks.slice(0, half), picks.slice(half)].filter((b) => b.length).map((b) => ({ picks: b, rounds: shape.rounds }));
  // Jumping jacks and marching do the same thing, so only one of them opens the day.
  const warmUps = WARM[wish.zone].filter((id, i, all) => !(wish.impact && i === 1 && all[0] === 'jumping-jacks'));
  const warm = share(warmUps, shape.warm, shape.warm > 200 ? 45 : 30, wish);
  const cool = share(COOL[wish.zone], shape.cool, shape.cool > 200 ? 45 : 30, wish, 'breathing');

  const sets = picks.length * shape.rounds;
  const twice = picks.filter((p) => exercise(p.id).sides).length * shape.rounds;
  const fixed = READY + shape.warm + shape.cool + (blocks.length - 1) * WATER;
  // One rest before every set, and one more before it gets quiet.
  const rests = sets + (cool.length ? 1 : 0);
  let work = shape.work;
  let side = 0;
  let spare = 0;
  for (; ; work -= 5) {
    side = Math.round(work * 0.75);
    spare = minutes * 60 - fixed - (sets - twice) * work - twice * side * 2;
    if (spare / rests >= 20 || work <= 30) break;
  }
  const rest = Math.floor(spare / rests);

  const steps: Step[] = [{ phase: 'ready', seconds: READY, id: warm[0]!.id }];
  for (const { id, seconds } of warm) steps.push({ phase: 'warm', seconds, id });
  // Seconds that cannot be shared out evenly go to the first rest, where there are things to be fetched.
  let extra = spare - rest * rests;
  blocks.forEach((block, b) => {
    for (let round = 0; round < block.rounds; round++) {
      block.picks.forEach(({ id }, place) => {
        const at = { id, block: b, round, place };
        steps.push({ ...at, phase: 'rest', seconds: rest + extra + (b && !round && !place ? WATER : 0) });
        extra = 0;
        if (exercise(id).sides) steps.push({ ...at, phase: 'work', seconds: side, side: 'left' }, { ...at, phase: 'work', seconds: side, side: 'right' });
        else steps.push({ ...at, phase: 'work', seconds: work });
      });
    }
  });
  if (cool.length) steps.push({ phase: 'rest', seconds: rest, id: cool[0]!.id });
  for (const { id, seconds } of cool) {
    if (exercise(id).sides) steps.push({ phase: 'cool', seconds: Math.ceil(seconds / 2), id, side: 'left' }, { phase: 'cool', seconds: Math.floor(seconds / 2), id, side: 'right' });
    else steps.push({ phase: 'cool', seconds, id });
  }
  return { wish: { ...wish, minutes }, blocks, warm, cool, work, side, rest, steps };
}

export const lasts = (steps: readonly Step[]): number => steps.reduce((sum, s) => sum + s.seconds, 0);

/** What else would do for the same part, easier ones first. */
export function instead({ id, group }: Pick, wish: Wish, taken: readonly Id[] = []): { id: Id; than: 'easier' | 'as hard' | 'harder' }[] {
  const level = exercise(id).level;
  return choices(group, wish)
    .filter((other) => other !== id && !taken.includes(other))
    .map((other) => ({ id: other, than: exercise(other).level < level ? ('easier' as const) : exercise(other).level > level ? ('harder' as const) : ('as hard' as const) }))
    .sort((a, b) => exercise(a.id).level - exercise(b.id).level);
}
