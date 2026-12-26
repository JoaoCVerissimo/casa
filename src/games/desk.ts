import { Desks } from '../casa/desk';

/** The sheets have nothing to tell the tables: both of them look at the same game. */
export interface News {
  chess: never;
  pool: never;
  patience: never;
  pinball: never;
}

/** Each sheet is only sent for when somebody goes there. */
const desks = new Desks<News>(
  {
    chess: () => import('./sheets/chess'),
    pool: () => import('./sheets/pool'),
    patience: () => import('./sheets/patience'),
    pinball: () => import('./sheets/pinball'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-games="${id}"]`)!,
  'This game did not arrive. Are you online? ',
);
export const { pickUp, putDown } = desks;
