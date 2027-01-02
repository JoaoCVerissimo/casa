import { Desks, type Hand as Reader } from '../casa/desk';
import { catching } from '../casa/drops';
import { linked, type Link } from '../lib/youtube';
import type { SheetId } from './pages';

/** What a sheet in here may want to know. */
export interface Hand extends Reader {
  /** Files were dropped somewhere on the page, or pasted. */
  take?(files: File[]): void;
  /** Or a link to a film. */
  link?(link: Link): void;
}

/** What is on the sheets in the music room. They talk to the record player and the piano themselves, so there is nothing to pass on. */
const desks = new Desks<Record<SheetId, never>, Hand>(
  {
    player: () => import('./sheets/player'),
    records: () => import('./sheets/records'),
    piano: () => import('./sheets/piano'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-music="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
export const { pickUp, putDown } = desks;
catching(() => desks.hand?.take);

/** Somebody brings a link along. Whoever pastes it into something that is meant for words gets it there. */
const brought = (e: Event, data: DataTransfer | null, where?: EventTarget | null) => {
  const link = (where as Element | null)?.closest?.('input, textarea') ? null : linked(data?.getData('text/plain') ?? '');
  if (!link || !desks.hand?.link) return;
  e.preventDefault();
  desks.hand.link(link);
};
addEventListener('paste', (e) => brought(e, e.clipboardData, e.target));
addEventListener('dragover', (e) => desks.hand?.link && e.dataTransfer?.types.includes('text/uri-list') && e.preventDefault());
addEventListener('drop', (e) => brought(e, e.dataTransfer, e.target));
