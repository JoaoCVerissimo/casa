/**
 * Makes a workout out of a wish: which part of the body, how many minutes, what there is to lift, and
 * whether it may shake. It lasts exactly as long as it was asked to.
 *
 * How it chooses: one exercise for each part first, the best one there is, and only then a second one.
 * So little time means fewer exercises, never worse ones. They are done in circles, so that one part
 * rests while the next one works, which takes about half the time and builds as much. That only goes for
 * as long as the next one is about something else: whoever does two for the same muscle in a row gets less
 * out of the second one. So before anybody begins, it puts every circle into an order where that never happens.
 */
import type { Muscle } from '../coach/body.ts';
import { BEST, exercise, type Group, type Id, type Zone } from './exercises.ts';

export interface Wish {
  zone: Zone;
  /** 10 to 60, in steps of 5. */
  minutes: number;
  dumbbells: boolean;
  /** Without it there are no jumps, and nothing that is rough on loose joints. */
  impact: boolean;
  /** Not if they need a rest. Then there is nothing to hold and nothing to lean on with them, and nothing that jumps either. */
  hands?: boolean;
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
  /** The second half of something that goes the other way round by then. */
  back?: true;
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
    soft: ['chest', 'shoulders', 'triceps', 'chest', 'core', 'shoulders', 'triceps', 'core'],
    hard: ['chest', 'shoulders', 'triceps', 'chest', 'pulse', 'shoulders', 'triceps', 'core'],
  },
  pull: {
    soft: ['back', 'rear', 'biceps', 'back', 'lower', 'biceps', 'grip', 'core'],
    hard: ['back', 'rear', 'biceps', 'back', 'pulse', 'lower', 'biceps', 'grip'],
  },
  legs: {
    // Nothing else in here does much for the calves. The glutes work in almost all of it.
    soft: ['squat', 'hinge', 'core', 'lunge', 'calves', 'side', 'glutes', 'core'],
    hard: ['squat', 'hinge', 'core', 'lunge', 'pulse', 'calves', 'side', 'glutes'],
  },
};
/** Where to look when a part has nothing left to choose from. */
const ELSE: Record<Group, Group> = {
  chest: 'shoulders', shoulders: 'chest', triceps: 'chest', back: 'rear', rear: 'back', biceps: 'rear', lower: 'core', grip: 'rear',
  squat: 'lunge', hinge: 'glutes', lunge: 'squat', glutes: 'hinge', calves: 'glutes', core: 'side', side: 'core', pulse: 'core',
};

/** Everybody walks before they jump. Second comes what is going to work, because there may only be time for two. */
const WARM: Record<Zone, readonly Id[]> = {
  push: ['march', 'arm-circles', 'jumping-jacks', 'inchworm', 'cat-cow', 'squat-and-reach', 'step-jacks', 'good-morning'],
  // Whatever is good for the back is more important here than jumping.
  pull: ['march', 'y-raise', 'arm-circles', 'good-morning', 'cat-cow', 'step-jacks', 'jumping-jacks', 'squat-and-reach', 'inchworm'],
  legs: ['march', 'squat-and-reach', 'jumping-jacks', 'good-morning', 'lunge-and-turn', 'cat-cow', 'step-jacks', 'arm-circles'],
};
const COOL: Record<Zone, readonly Id[]> = {
  push: ['chest-opener', 'arm-across', 'child', 'cobra', 'side-bend', 'cat-cow'],
  pull: ['child', 'arm-across', 'side-bend', 'forward-fold', 'cat-cow'],
  legs: ['hip-stretch', 'figure-four', 'thigh-stretch', 'forward-fold', 'child', 'side-bend', 'cat-cow'],
};
/** Most of those pull with the hands, or lean on them. These do neither. */
const COOL_HANDS: Record<Zone, readonly Id[]> = {
  push: ['wall-chest-stretch', 'shell', 'open-book', 'side-bend'],
  pull: ['shell', 'open-book', 'side-bend', 'wall-chest-stretch'],
  legs: ['calf-stretch', 'open-book', 'shell', 'side-bend'],
};

/** Whoever spares their hands has no use for dumbbells, and does not jump, because whoever falls lands on them. */
const gently = (wish: Wish): Wish => (wish.hands === false ? { ...wish, dumbbells: false, impact: false } : wish);

/** Whether somebody with this wish can do it. */
export const suits = (id: Id, { dumbbells, impact, hands }: Omit<Wish, 'zone' | 'minutes'>): boolean => {
  const it = exercise(id);
  return (dumbbells || !it.needs?.includes('dumbbells')) && (impact || !(it.impact || it.rough)) && (hands !== false || !!it.hands);
};

/** The muscle an exercise is about. */
export const main = (id: Id): Muscle => exercise(id).works[0]!;

/** What the coach would choose from for a part of the body, best first, and what else would do. */
const lists = (group: Group, asked: Wish): [best: Id[], spare: Id[]] => {
  const it = BEST[group];
  const wish = gently(asked);
  const { best = [], spare = [] } = it.hands ?? {};
  if (wish.hands === false) return [best, spare].map((all) => all.filter((id) => suits(id, wish))) as [Id[], Id[]];
  const order = (!wish.impact && it.easy) || it;
  // Whoever has just done squats should not get their breath back with something that is for the thighs again.
  const good = (id: Id) => suits(id, wish) && !(group === 'pulse' && wish.zone === 'legs' && main(id) === 'quads');
  return [(wish.dumbbells ? order.loaded : order.free).filter(good), (it.spare ?? []).filter(good)];
};
/** Everything that would do for it. */
export const choices = (group: Group, wish: Wish): Id[] => [...new Set(lists(group, wish).flat())];

function pick(wish: Wish, many: number, { done = 0, swaps = {} }: Habits): Pick[] {
  const picks: Pick[] = [];
  const has = (id: Id) => picks.some((p) => p.id === id || p.first === id);
  const order = ORDER[wish.zone][wish.impact ? 'hard' : 'soft'].slice(0, many);
  // One thing that jumps is enough for a day. Tired legs land badly.
  const calm = (group: Group, id: Id) => group === 'pulse' || !order.includes('pulse') || !exercise(id).impact;
  /** What is left for a part, the good ones first, and the others only when there are none of those any more. */
  const left = (group: Group) => lists(group, wish).map((all) => all.filter((id) => !has(id) && calm(group, id))).find((all) => all.length);
  order.forEach((wanted, place) => {
    let group = wanted;
    for (let tries = 0; !left(group) && tries < 3; tries++) group = ELSE[group];
    const all = left(group);
    if (!all) return;
    // The first three are always the best there are, so that there is something to get better at. All the others take turns.
    const first = all[place < 3 && group !== 'core' ? 0 : done % all.length]!;
    const other = swaps[first];
    picks.push({ id: other && suits(other, wish) && !has(other) ? other : first, group, first });
  });
  return picks;
}

/** How bad it is to do one right after the other: very, if both are about the same muscle. */
const SAME = 100;
const clash = (a: Id, b: Id): number =>
  (main(a) === main(b) ? SAME : 0) + (exercise(a).impact && exercise(b).impact ? 10 : 0) + (exercise(a).works.some((m) => exercise(b).works.includes(m)) ? 1 : 0);
const orders = <T>(all: readonly T[]): T[][] => (all.length < 2 ? [[...all]] : all.flatMap((it, i) => orders(all.filter((_, k) => k !== i)).map((rest) => [it, ...rest])));

/** Puts a circle into the best order, and says how bad that still is. After the last one it begins again, so those two are neighbours as well. */
function round(picks: Pick[], before?: Pick): { picks: Pick[]; bad: number } {
  const bad = (all: Pick[]) => all.reduce((sum, { id }, i) => sum + clash(all.at(i - 1)!.id, id), before ? clash(before.id, all[0]!.id) : 0);
  // The day begins with the most important one, as long as nobody is tired.
  const all = before ? orders(picks) : orders(picks.slice(1)).map((rest) => [picks[0]!, ...rest]);
  return all.map((it) => ({ picks: it, bad: bad(it) })).reduce((a, b) => (b.bad < a.bad ? b : a));
}

/** One circle, or two if there is a lot to do: the most important half first. If there is no good order for that, two of them change places. */
function circles(picks: Pick[]): Pick[][] {
  if (picks.length < 6) return [round(picks).picks];
  const half = Math.ceil(picks.length / 2);
  const split = (all: Pick[]) => {
    const one = round(all.slice(0, half));
    const two = round(all.slice(half), one.picks.at(-1));
    return { circles: [one.picks, two.picks], bad: one.bad + two.bad };
  };
  let best = split(picks);
  for (let i = half - 1; i && best.bad >= SAME; i--) {
    for (let k = half; k < picks.length; k++) {
      const it = split(picks.map((p, at) => (at === i ? picks[k]! : at === k ? picks[i]! : p)));
      if (it.bad < best.bad) best = it;
    }
  }
  return best.circles;
}

const share = (ids: readonly Id[], seconds: number, each: number, wish: Wish, last?: Id) => {
  if (!seconds) return [];
  const fit = ids.filter((id) => suits(id, wish));
  const many = Math.min(fit.length + (last ? 1 : 0), Math.max(1, Math.round(seconds / each)));
  const chosen = [...fit.slice(0, last ? many - 1 : many), ...(last ? [last] : [])];
  const long = Math.floor(seconds / chosen.length);
  return chosen.map((id, i) => ({ id, seconds: long + (i < seconds - long * chosen.length ? 1 : 0) }));
};

/** Before and after the work: one step, or two if something has to change halfway. Nobody can look at a clock while they stretch. */
function halves(phase: 'warm' | 'cool', { id, seconds }: { id: Id; seconds: number }): Step[] {
  const { sides, turns } = exercise(id);
  const [first, second]: Step[] = [{ phase, seconds: Math.ceil(seconds / 2), id }, { phase, seconds: Math.floor(seconds / 2), id }];
  if (sides) return [{ ...first!, side: 'left' }, { ...second!, side: 'right' }];
  return turns ? [first!, { ...second!, back: true }] : [{ phase, seconds, id }];
}

export function plan(asked: Wish, habits: Habits = {}): Plan {
  const wish = gently(asked);
  const minutes = Math.min(MINUTES.most, Math.max(MINUTES.least, Math.round(wish.minutes / MINUTES.step) * MINUTES.step));
  const shape = SHAPES[minutes]!;
  const picks = pick(wish, shape.picks, habits);
  const blocks = circles(picks).map((b) => ({ picks: b, rounds: shape.rounds }));
  const warmUps = WARM[wish.zone].filter((id) => !picks.some((p) => p.id === id));
  const warm = share(warmUps, shape.warm, shape.warm > 200 ? 45 : 30, wish);
  const cool = share((wish.hands === false ? COOL_HANDS : COOL)[wish.zone], shape.cool, shape.cool > 200 ? 45 : 30, wish, 'breathing');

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
  for (const it of warm) steps.push(...halves('warm', it));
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
  for (const it of cool) steps.push(...halves('cool', it));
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
