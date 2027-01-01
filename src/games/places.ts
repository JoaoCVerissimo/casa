import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { facing } from '../casa/pose';
import type { Place } from '../casa/room';
import { chess } from './chess/set';
import { pickUp, putDown } from './desk';
import type { Games } from './games';
import { cards } from './patience/set';
import { pinball } from './pinball/set';
import { BOOKS } from './plan';
import { pointer } from './point';
import { pool } from './pool/set';
import { layerOf, rootOf } from './table';

/** Nobody stands further away from the books than this, or the armchair would be in the way. In metres. */
const NEAR = 1.2;

/** The books on how to play. Nothing about them moves: whoever goes there takes one off the shelf, by its back or from the list, and that happens on the page. */
function books(casa: Casa): Place {
  const { x, y, z, thick, high, colours } = BOOKS;
  const half = thick * 2 + 0.01;
  const middle = new THREE.Vector3(x, y + high / 2, z);
  const root = rootOf(casa, 'books');
  const [layer, where] = [layerOf(casa, 'books'), pointer(casa, () => place, middle.clone().setZ(z), new THREE.Vector3(0, 0, 1))];
  /** The one that somebody points at. */
  const pointed = (e: MouseEvent) => {
    const p = where(e);
    return p && Math.abs(p.y - middle.y) < high / 2 ? Object.keys(colours)[Math.floor((p.x - x) / (thick + 0.002) + 2)] : undefined;
  };
  layer.addEventListener('pointermove', (e) => (layer.style.cursor = pointed(e) ? 'pointer' : ''));
  layer.addEventListener('click', (e) => {
    const id = pointed(e);
    if (id) location.hash = id;
  });
  const place: Place = {
    id: 'games/books',
    root,
    handle: new THREE.Box3(new THREE.Vector3(x - half - 0.06, y, z - 0.2), new THREE.Vector3(x + half + 0.06, y + high + 0.03, z)),
    pose(width, height) {
      const beside = !casa.stacked;
      const free = beside ? { w: width - root.querySelector<HTMLElement>('.sheet')!.offsetWidth - 28, h: height } : { w: width, h: height * 0.42 };
      const scale = Math.min((free.w * 0.62) / (half * 2), (free.h * (beside ? 0.42 : 0.6)) / high);
      return facing(middle, 0, scale, Math.max(0.3, height / 2 / scale / NEAR), width, height, free.w / 2, beside ? free.h * 0.5 : free.h * 0.56, 0.05);
    },
    approach: () => void pickUp('books'),
    leave: () => putDown('books'),
  };
  return place;
}

/** All the places in the games room. */
export const places = (casa: Casa, games: Games): Place[] => [chess(casa, casa.renderer), pool(casa, casa.renderer, games.lamp), cards(casa, casa.renderer), pinball(casa, casa.renderer), books(casa)];
