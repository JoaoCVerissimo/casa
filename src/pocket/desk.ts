import { Desks } from '../casa/desk';

/** What the sheet can tell the key: how much of the house is packed, from 0 to 1, and whether somebody has the key. */
export interface KeyNews {
  share: number | null;
  gone: boolean;
}

/** The sheet next to the key. It is only sent for when somebody goes there. */
export const { pickUp, putDown, listen } = new Desks<{ key: KeyNews }>({ key: () => import('./sheet') }, () => document.querySelector<HTMLElement>('[data-key]')!, 'This page did not arrive. Are you online? ');
