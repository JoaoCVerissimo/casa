import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { aim, type Pose } from '../casa/pose';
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

/** Finds out where somebody points on something flat. `up` is which way it faces. */
export function pointer(casa: Casa, place: () => Place, on: THREE.Vector3, up = new THREE.Vector3(0, 1, 0)): (e: { clientX: number; clientY: number }) => THREE.Vector3 | null {
  const camera = new THREE.PerspectiveCamera();
  const flat = new THREE.Plane().setFromNormalAndCoplanarPoint(up, on);
  const ray = new THREE.Ray();
  return ({ clientX, clientY }) => {
    const { width, height } = casa;
    aim(camera, place().pose(width, height), width / height);
    ray.origin.copy(camera.position);
    ray.direction.set((clientX / width) * 2 - 1, 1 - (clientY / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    return ray.intersectPlane(flat, new THREE.Vector3());
  };
}

/** Somebody who wants to know when something has changed. */
export type Ear = () => void;
/** What a game, its table and its sheet have in common. */
export class Heard {
  private ears = new Set<Ear>();
  hear(ear: Ear): void {
    this.ears.add(ear);
  }
  protected tell(): void {
    for (const ear of this.ears) ear();
  }
}
