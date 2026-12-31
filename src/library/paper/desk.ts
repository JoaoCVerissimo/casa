import { Desks } from '../../casa/desk';
import type { Edition } from './edition';

/** The sheet next to the paper. It is only sent for when somebody goes there, and it tells the paper what to print. */
export const { pickUp, putDown, listen } = new Desks<{ paper: Edition }>({ paper: () => import('./sheet') }, () => document.querySelector<HTMLElement>('[data-paper]')!, 'The paper did not arrive. Are you online? ');
