import { Desks } from '../casa/desk';

/** The sheets have nothing to tell the tables: both of them look at the same game. And books stand where they stand. */
export interface News {
  chess: never;
  pool: never;
  patience: never;
  pinball: never;
  books: never;
}

/** Each sheet is only sent for when somebody goes there. */
const desks = new Desks<News>(
  {
    chess: () => import('./sheets/chess'),
    pool: () => import('./sheets/pool'),
    patience: () => import('./sheets/patience'),
    pinball: () => import('./sheets/pinball'),
    books: () => import('./sheets/books'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-games="${id}"]`)!,
  'This did not arrive. Are you online? ',
);
export const { pickUp, putDown } = desks;
