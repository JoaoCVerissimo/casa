import type * as THREE from 'three';
import type { Casa } from '../casa/casa';
import type { Pose } from '../casa/pose';
import type { Place } from '../casa/room';
import { pickUp, putDown } from './desk';
import { fitted, type Look } from './fit';
import type { Front } from './front';
import type { SheetId } from './pages';
import { ROOM } from './plan';

/** How much of a narrow window belongs to the game. The same number is in `style.css`. */
const SHARE = 0.62;

export interface Table {
  id: SheetId;
  /** What somebody touches from the door. */
  handle: THREE.Box3;
  front: Front;
  /** How to look at it, in a window that is narrow or in one that is not. */
  look(tall: boolean): Look;
  update: NonNullable<Place['update']>;
  /** How much of a narrow window belongs to the game, if it needs more than the others. `style.css` has to know as well. */
  share?: number;
  /** Somebody sits down, or gets up again. */
  here?(on: boolean): void;
}

/** A game as a place to go to: the table itself, and next to it a sheet with everything that is written down. */
export function table(casa: Casa, { id, handle, front, look, update, here, share = SHARE }: Table): Place {
  const root = rootOf(casa, id);
  let size = '';
  let pose!: Pose;
  return {
    id: `games/${id}`,
    root,
    handle,
    pose(width, height) {
      const now = `${width} ${height} ${casa.stacked}`;
      if (now === size) return pose;
      size = now;
      const sheet = root.querySelector<HTMLElement>('.sheet')!;
      const top = width > 760 ? 66 : 58;
      const tall = casa.stacked;
      const free = tall ? { x: 10, y: top, w: width - 20, h: height * share - top - 8 } : { x: 24, y: Math.min(top, height * 0.14), w: width - sheet.offsetWidth - 28 - 48, h: height * 0.96 - Math.min(top, height * 0.14) };
      return (pose = fitted(look(tall), free, width, height, ROOM.top - 0.42));
    },
    approach() {
      here?.(true);
      void pickUp(id);
    },
    leave() {
      here?.(false);
      putDown(id);
    },
    ready: front.ready,
    draw: front.draw,
    around: true,
    update,
  };
}

export const rootOf = (casa: Casa, id: SheetId): HTMLElement => casa.root.querySelector<HTMLElement>(`[data-games="${id}"]`)!;
export const layerOf = (casa: Casa, id: SheetId): HTMLElement => rootOf(casa, id).querySelector<HTMLElement>('.touch')!;
