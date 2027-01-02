import { Desks, type Hand } from '../casa/desk';
import type { SheetId } from './pages';

type News = Record<SheetId, never>;

/** The sheets in the back room. Whoever sits down at a table gets the one that belongs to it. */
export const { pickUp, putDown } = new Desks<News, Hand>(
  { poker: () => import('./poker/sheet'), sueca: () => import('./sueca/sheet'), bisca: () => import('./bisca/sheet') },
  (id) => document.querySelector<HTMLElement>(`[data-backroom="${id}"]`)!,
  'This did not get here. Are you online? ',
);
