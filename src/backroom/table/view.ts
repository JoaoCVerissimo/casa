import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import type { Pose } from '../../casa/pose';
import { fitted, seenAt } from '../../games/fit';
import type { SheetId } from '../pages';
import { ROOM } from '../plan';

/** How much of a narrow window belongs to the table. The same number is in `style.css`. */
const SHARE = 0.54;

interface Looks {
  /** The middle of the table, and how high it is. */
  on: { x: number; z: number; top: number };
  /** What has to be in the picture, in a window that is narrow or in one that is not. */
  reach(tall: boolean): { x: number; far: number; near: number };
  /** How far to look down, in radians, in the same two windows. */
  nod: { tall: number; wide: number };
  /** Eyes get used to a table that is brighter or darker than the room around it. */
  exposure: number;
  /** How high somebody can look from. */
  ceiling?: number;
  /** The window has become narrow, or is not any more. */
  turned(): void;
  /** What is written over the picture, and which spot on the table that belongs to. */
  signs(tall: boolean): readonly (readonly [el: HTMLElement, spot: readonly [x: number, z: number]])[];
}

export const rootOf = (casa: Casa, id: SheetId): HTMLElement => casa.root.querySelector<HTMLElement>(`[data-backroom="${id}"]`)!;
/** What lies over the table, for everything that is written there. */
export const layerOf = (casa: Casa, id: SheetId): HTMLElement => rootOf(casa, id).querySelector<HTMLElement>('.touch')!;

/** Where to look at a table from. It keeps everything that is written over the picture in its place as well. */
export function view(casa: Casa, id: SheetId, { on: { x: X, z: Z, top: TOP }, reach, nod, exposure, ceiling = ROOM.top - 0.3, turned, signs }: Looks): (width: number, height: number) => Pose {
  const sheet = rootOf(casa, id).querySelector<HTMLElement>('.sheet')!;
  const v = new THREE.Vector3();
  let [size, tall] = ['', casa.stacked];
  let pose!: Pose;
  return (width, height) => {
    const now = `${width} ${height} ${casa.stacked}`;
    if (now === size) return pose;
    size = now;
    const [top, far] = [width > 760 ? 66 : 58, reach(casa.stacked)];
    const free = casa.stacked
      ? { x: 6, y: top + 4, w: width - 12, h: height * SHARE - top - 12 }
      : { x: 24, y: Math.min(top, height * 0.12), w: width - sheet.offsetWidth - 28 - 48, h: height * 0.97 - Math.min(top, height * 0.12) };
    const points = [[-far.x, far.far], [far.x, far.far], [far.x, far.near], [-far.x, far.near]].map(([x, z]) => new THREE.Vector3(X + x!, TOP, Z + z!));
    pose = { ...fitted({ points, turn: 0, nod: casa.stacked ? nod.tall : nod.wide, lens: 0.34 }, free, width, height, ceiling), exposure };
    if (tall !== casa.stacked) {
      tall = casa.stacked;
      turned();
    }
    for (const [el, [x, z]] of signs(tall)) {
      const at = seenAt(pose, v.set(X + x, TOP, Z + z), width, height);
      el.style.translate = `${Math.round(at[0])}px ${Math.round(at[1])}px`;
    }
    return pose;
  };
}
