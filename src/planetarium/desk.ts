import { Desks, type Hand } from '../casa/desk';
import type { Phone } from './held/phone';
import type { Launch } from './live/launches';
import type { Path } from './live/satellites';
import type { Story } from './live/news';
import type { Thing } from './sky/things';
import type { Flight } from './things/orrery';

/** What the sheets can tell the room. */
export interface News {
  /**
   * The sky at some other time, or as it is if there is none. `turned` is for whoever watches a whole year go by, always
   * at the same hour. Then what it is about, and whether to turn there. And which way to look, and what to show. And the
   * phone, for as long as somebody holds it up to the sky.
   */
  sky:
    | { kind: 'when'; at: number | null; turned?: number }
    | { kind: 'about'; on: Thing | null; go: boolean }
    | { kind: 'look'; way: 'north' | 'east' | 'south' | 'west' | 'up' }
    | { kind: 'show'; figures: boolean; names: boolean; way: boolean }
    | { kind: 'hold'; phone: Phone | null };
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
