import { Desks } from '../casa/desk';
import type { TableNews } from './things';
import type { VaultNews } from './vault';

/** What the sheets can tell the room. The board and the clocks find out for themselves. */
export interface News extends TableNews {
  stocks: never;
  markets: never;
  vault: VaultNews;
}

/** Each sheet is only sent for when somebody goes there. */
const desks = new Desks<News>(
  {
    stocks: () => import('./sheets/stocks'),
    markets: () => import('./sheets/markets'),
    gold: () => import('./sheets/gold'),
    bitcoin: () => import('./sheets/bitcoin'),
    cycles: () => import('./sheets/cycles'),
    savings: () => import('./sheets/savings'),
    vault: () => import('./sheets/vault'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-finance="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
export const { pickUp, putDown, listen } = desks;
