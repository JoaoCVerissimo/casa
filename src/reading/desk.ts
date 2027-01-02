import { Desks } from '../casa/desk';

/** What the sheets can tell the room. */
export interface News {
  /** Somebody has picked this one. */
  books: { chosen: string };
  book: never;
  radio: never;
  /** How far the book is that is being bound, from 0 to 1, and what it is bound in. */
  bindery: { share?: number | null; cloth?: string };
}

/** Each sheet is only sent for when somebody goes there. */
const desks = new Desks<News>(
  {
    books: () => import('./sheets/books'),
    book: () => import('./book/page'),
    radio: () => import('./sheets/radio'),
    bindery: () => import('./sheets/bindery'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-reading="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
export const { pickUp, putDown, listen } = desks;
