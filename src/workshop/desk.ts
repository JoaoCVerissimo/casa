import { Desks, type Desk as Any, type Hand as Reader } from '../casa/desk';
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

/* Files can be dropped anywhere, not only on the box that says so. ---------------------------- */

const files = (data: DataTransfer | null): File[] => [...(data?.files ?? [])];
const carries = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
let depth = 0;
const over = (on: boolean) => {
  if (!on) depth = 0;
  document.documentElement.classList.toggle('dropping', on && !!desks.hand?.take);
};

addEventListener('dragenter', (e) => {
  if (!carries(e)) return;
  depth++;
  over(true);
});
addEventListener('dragleave', (e) => {
  if (carries(e) && --depth <= 0) over(false);
});
addEventListener('dragover', (e) => {
  // Without this the browser would leave the house and open the file.
  if (carries(e)) e.preventDefault();
});
addEventListener('drop', (e) => {
  if (!carries(e)) return;
  e.preventDefault();
  over(false);
  desks.hand?.take?.(files(e.dataTransfer));
});
addEventListener('paste', (e) => {
  const got = files(e.clipboardData);
  const take = desks.hand?.take;
  if (!got.length || !take) return;
  e.preventDefault();
  take(got);
});
