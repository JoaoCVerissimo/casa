import { Desks, type Hand } from '../casa/desk';
import type { Launch } from './live/launches';
import type { Path } from './live/satellites';
import type { Story } from './live/news';
import type { Ground, Wanderer } from './sky/heaven';
import type { Flight } from './things/orrery';

/** What the sheets can tell the room. */
export interface News {
  /** Look there, at that time, from that place. */
  sky: { kind: 'when'; at: number | null } | { kind: 'where'; ground: Ground } | { kind: 'look'; at: Wanderer | string } | { kind: 'show'; lines: boolean; names: boolean; signs: boolean };
  /** Which mission is on the table, or who else is out there if it is none in particular. And at what time: null is now. */
  missions: { kind: 'mission'; flight: Flight | null; others: Flight[] } | { kind: 'when'; at: number | null };
  /** Which launch the board is about. */
  launches: { launch: Launch | null };
  /** What goes around the globe, and which of them somebody follows. */
  orbit: { paths: Path[]; first: Path | null; follow: boolean };
  /** What is on the front page. */
  news: { stories: Story[] };
}

/** What the room can tell the sheet that is lying there: somebody has touched something. */
export interface Told extends Hand {
  touched?(what: string): void;
}

/** Each sheet is only sent for when somebody goes there. */
export const desks = new Desks<News, Told>(
  {
    sky: () => import('./sheets/sky'),
    missions: () => import('./sheets/missions'),
    launches: () => import('./sheets/launches'),
    orbit: () => import('./sheets/orbit'),
    news: () => import('./sheets/news'),
  },
  (id) => document.querySelector<HTMLElement>(`[data-planetarium="${id}"]`)!,
  'This page did not arrive. Are you online? ',
);
export const { pickUp, putDown, listen } = desks;
