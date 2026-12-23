import { Desks, type Desk as Any, type Hand as Reader } from '../casa/desk';
import { catching } from '../casa/drops';
import type { News } from './things';

/** What a tool gets when somebody picks it up. */
export type Desk<N = unknown> = Any<N>;

/** What a tool may want to know afterwards. */
export interface Hand extends Reader {
  /** Files were dropped somewhere on the page, or pasted. */
  take?(files: File[]): void;
}

/** What the tools do. Each is only sent for when somebody picks it up. */
const desks = new Desks<News, Hand>(
  {
    gold: () => import('./tools/gold'),
    bitcoin: () => import('./tools/bitcoin'),
    cycles: () => import('./tools/cycles'),
    random: () => import('./tools/random'),
    pdf: () => import('./tools/pdf'),
    crop: () => import('./tools/crop'),
    convert: () => import('./tools/convert'),
    metadata: () => import('./tools/metadata'),
    hide: () => import('./tools/hide'),
    lock: () => import('./tools/lock'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-tool="${id}"]`)!,
  'This tool did not arrive. Are you online? ',
);
export const { pickUp, putDown, listen } = desks;

catching(() => desks.hand?.take);
