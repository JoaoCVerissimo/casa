import { keep } from '../../casa/keep';
import type { Names } from './notes.ts';

/** How somebody likes it on this device. */
export const likes = keep('piano-likes', { names: 'letters' as Names, loud: 0.8, sound: true, labels: true, fingers: true, marks: true, letters: false }, 'music');

/** What somebody knows about a piece by now. */
export interface Known {
  when: string;
  /** The fastest all of it has gone well with the beat, with both hands. */
  pace?: number;
  /** Bars that would like another look, the way people count them. */
  weak?: number[];
}
/** How far somebody is. This travels in the trunk, see `src/mine/things.ts`. */
export const known = keep('piano', { done: {} as Record<string, string>, pieces: {} as Record<string, Known> }, 'music');
