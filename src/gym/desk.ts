import { Desks } from '../casa/desk';
import type { Muscle } from './coach/body';
import type { Id } from './training/exercises';
import type { Phase } from './training/session';

/** What a sheet may want from the room. */
export type News =
  /** The coach should do this, or nothing at all. Then it can still point out a muscle. */
  | { show: Id; side?: 'left' | 'right'; back?: boolean }
  | { show: null; muscle?: Muscle }
  /** What the board on the wall should say, while somebody trains. */
  | { time: { phase: Phase; left: number; round: string; paused: boolean } | null }
  /** There is something to be glad about. */
  | { cheer: true };

export type SheetId = 'workout' | 'exercises' | 'diary';

export const { pickUp, putDown, listen } = new Desks<Record<SheetId, News>>(
  {
    workout: () => import('./sheets/workout'),
    exercises: () => import('./sheets/exercises'),
    diary: () => import('./sheets/diary'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-gym="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
