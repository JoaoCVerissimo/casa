import { Desks } from '../casa/desk';

/** What the sheets can tell the room. */
export interface News {
  /** Somebody has picked this one. */
  books: { chosen: string };
  book: never;
  radio: never;
}

/** Each sheet is only sent for when somebody goes there. */
const desks = new Desks<News>(
  {
    books: () => import('./sheets/books'),
    book: () => import('./book/page'),
    radio: () => import('./sheets/radio'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-reading="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
export const { pickUp, putDown, listen } = desks;
