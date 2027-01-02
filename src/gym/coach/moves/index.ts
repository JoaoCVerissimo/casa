/** Everything the coach knows. What it is good for is in `../../training/exercises.ts`. */
import type { Move } from '../move.ts';
import { CORE } from './core.ts';
import { COOL_DOWN, WARM_UP } from './ends.ts';
import { HANDS_FREE } from './hands.ts';
import { LEGS_AND_HIPS } from './legs.ts';
import { PULL } from './pull.ts';
import { PUSH } from './push.ts';

export const MOVES: Record<string, Move> = { ...PUSH, ...PULL, ...LEGS_AND_HIPS, ...CORE, ...WARM_UP, ...COOL_DOWN, ...HANDS_FREE };
