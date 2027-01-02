import { Desks } from '../casa/desk';
import type { SheetId } from './pages';

/** What a sheet may want from the thing it belongs to. */
export interface News extends Record<SheetId, unknown> {
  /** Another card comes out of the box, with this on it. Nothing puts it back. */
  recipes: { card: string };
  /** What is on the list, and how much of it is ticked off. */
  list: { lines: { text: string; done: boolean }[] };
  /** How much is left on the next timer, in minutes. Null if there is none. */
  timers: { left: number | null; rings: boolean };
}

/** The sheets in the kitchen. */
export const { pickUp, putDown, listen } = new Desks<News>(
  { recipes: () => import('./sheets/recipes'), list: () => import('./sheets/list'), timers: () => import('./sheets/timers') },
  (id) => document.querySelector<HTMLElement>(`[data-kitchen="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
