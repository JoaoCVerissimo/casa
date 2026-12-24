import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { facing, type Pose } from '../../casa/pose';
import type { Place } from '../../casa/room';
import { pickUp, putDown } from '../desk';
import type { SheetId } from '../pages';

type Vec = readonly [number, number, number];
export const box = (a: Vec, b: Vec): THREE.Box3 => new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b));
export const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

/** How much room there is next to the sheet of paper, or above it. */
export function free(casa: Casa, root: HTMLElement, width: number, height: number): { w: number; h: number; beside: boolean } {
  const beside = !casa.stacked;
  return beside ? { w: width - root.querySelector<HTMLElement>('.sheet')!.offsetWidth - 28, h: height, beside } : { w: width, h: height * 0.42, beside };
}

export const rootOf = (casa: Casa, id: SheetId): HTMLElement => casa.root.querySelector<HTMLElement>(`[data-planetarium="${id}"]`)!;
/** What lies over the room, for whoever wants to turn something in it. */
export const layerOf = (casa: Casa, id: SheetId): HTMLElement => rootOf(casa, id).querySelector<HTMLElement>('.touch')!;

/** What to look at: where its middle is, how large it is, and from where to look at it. */
export interface Look {
  middle: THREE.Vector3;
  wide: number;
  high: number;
  turn?: number;
  nod?: number;
  lens?: number;
  /** How far away somebody may stand at most, in metres, because something would be in the way. */
  near?: number;
}

/** A place with a sheet of paper next to it. */
export function place(casa: Casa, id: SheetId, handle: THREE.Box3, looks: Look | (() => Look), more: Partial<Place> & { zoom?: () => number; nod?: () => number } = {}): Place {
  const root = rootOf(casa, id);
  const { zoom, nod, ...rest } = more;
  return {
    id: `planetarium/${id}`,
    root,
    handle,
    pose(width, height): Pose {
      const look = typeof looks === 'function' ? looks() : looks;
      const { w, h, beside } = free(casa, root, width, height);
      const scale = Math.min((w * 0.9) / look.wide, (h * 0.84) / look.high) * (zoom?.() ?? 1);
      // On a narrow window it takes some distance to see all of it, or else a wider view from closer by.
      const lens = Math.max(look.lens ?? 0.34, look.near ? height / 2 / scale / look.near : 0);
      return facing(look.middle, look.turn ?? 0, scale, lens, width, height, w / 2 + (beside ? 6 : 0), h * (beside ? 0.5 : 0.53), nod?.() ?? look.nod ?? 0);
    },
    approach: () => void pickUp(id),
    leave: () => putDown(id),
    ...rest,
  };
}
