import { keep } from '../../casa/keep';
import type { Id } from './exercises';

interface Kept {
  minutes: number;
  dumbbells: boolean;
  impact: boolean;
  /** Not if they need a rest. See `Wish` in `session.ts`. */
  hands: boolean;
  /** What to do instead of what. */
  swaps: Partial<Record<Id, Id>>;
  /** How heavy the dumbbells were, in kilograms. */
  weights: Partial<Record<Id, number>>;
}

/** How somebody wants to train. The morning paper reads the same one, or it would not hear about a change in this window. */
export const wish = keep<Kept>('wish', { minutes: 30, dumbbells: true, impact: true, hands: true, swaps: {}, weights: {} }, 'gym');
