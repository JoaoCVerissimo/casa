import { keep } from '../../casa/keep';
import type { Spot } from './rules';

/** A move as three short words, so that a whole game fits into what a browser remembers. */
export type Short = [from: Spot, to: Spot, many: number];

/** How far somebody is with the cards of the day. The morning paper reads the same one, or it would not hear about a move in this window. */
export const ofDay = keep('patience-today', { day: '', moves: [] as Short[] }, 'games');
