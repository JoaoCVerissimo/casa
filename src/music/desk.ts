import { Desks, type Hand as Reader } from '../casa/desk';
import { catching } from '../casa/drops';
import type { SheetId } from './pages';

/** What a sheet in here may want to know. */
export interface Hand extends Reader {
  /** Files were dropped somewhere on the page, or pasted. */
  take?(files: File[]): void;
}

/** What is on the sheets in the music room. They talk to the record player themselves, so there is nothing to pass on. */
const desks = new Desks<Record<SheetId, never>, Hand>(
  {
    player: () => import('./sheets/player'),
    records: () => import('./sheets/records'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-music="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
export const { pickUp, putDown } = desks;
catching(() => desks.hand?.take);
