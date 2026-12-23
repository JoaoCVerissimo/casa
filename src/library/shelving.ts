import * as THREE from 'three';
import { linear } from '../casa/skins';
import { sheetAt } from '../casa/shell';
import { dice } from '../lib/dice';
import { plan, rows, SET_BACK, type Row } from './plan';

/** Books, and how they stand on a shelf. */

/** Part of a shelf that has something real on it, in metres along the wall. */
export interface Taken {
  row: Row;
  from: number;
  to: number;
}

/**
 * A book one unit big, standing on its own foot, its spine at the front and a little rounded.
 * `cover` leaves out the top and the bottom, so the pages show. `pages` is what goes inside.
 */
export function bookShape(columns = 1, bulge = 0, only: 'all' | 'cover' | 'pages' = 'all'): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const face = (corners: [number, number, number][], normals: [number, number, number][], uvs: [number, number][]) => {
    const first = position.length / 3;
    corners.forEach((p, i) => {
      position.push(...p);
      normal.push(...normals[i]!);
      uv.push(...uvs[i]!);
    });
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const flat = (n: [number, number, number]) => [n, n, n, n] as [number, number, number][];
  const round = (x: number) => -bulge * (x * 2) ** 2;
  const lean = (x: number): [number, number, number] => (columns > 1 ? [Math.sin(x * 1.25), 0, Math.cos(x * 1.25)] : [0, 0, 1]);
  const none: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  if (only !== 'pages') {
    for (let i = 0; i < columns; i++) {
      const a = i / columns - 0.5;
      const b = (i + 1) / columns - 0.5;
      face([[a, 0, round(a)], [b, 0, round(b)], [b, 1, round(b)], [a, 1, round(a)]], [lean(a), lean(b), lean(b), lean(a)], [[a + 0.5, 0], [b + 0.5, 0], [b + 0.5, 1], [a + 0.5, 1]]);
    }
    face([[-0.5, 0, -1], [-0.5, 0, -bulge], [-0.5, 1, -bulge], [-0.5, 1, -1]], flat([-1, 0, 0]), none);
    face([[0.5, 0, -bulge], [0.5, 0, -1], [0.5, 1, -1], [0.5, 1, -bulge]], flat([1, 0, 0]), none);
  }
  if (only !== 'cover') {
    const [x, y, z] = only === 'pages' ? [0.47, 0.988, -bulge - 0.004] : [0.5, 1, -bulge];
    face([[-x, y, z], [x, y, z], [x, y, -1], [-x, y, -1]], flat([0, 1, 0]), none);
    face([[-x, 0, -1], [x, 0, -1], [x, 0, z], [-x, 0, z]], flat([0, -1, 0]), none);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Which way a book on this wall looks. */
export const facing = (row: Row): number => ({ north: 0, west: Math.PI / 2, east: -Math.PI / 2 })[row.wall.id];

/** A book's share of the light on its shelf: a corner, and how far it reaches from there. */
export function shareOf(row: Row, from: number, to: number, high: number): [number, number, number, number] {
  const s = (a: number) => {
    const share = (a - row.from) / (row.to - row.from);
    return row.wall.id === 'west' ? 1 - share : share;
  };
  const [x0, y0] = sheetAt(plan, row.box, row.wall.out, s(from), 0);
  const [x1, y1] = sheetAt(plan, row.box, row.wall.out, s(to), Math.min(1, high / row.clear));
  return [x0, y0, x1 - x0, y1 - y0];
}

export interface Old {
  matrix: THREE.Matrix4;
  share: number[];
  colour: [number, number, number];
  /** See BINDING in `material.ts`. */
  book: [seed: number, label: number, gold: number, high: number];
  /** Somebody will see this one from close by. */
  near: boolean;
}

/** What bookbinders had, and how much they liked it. */
const LEATHER: [colour: string, much: number][] = [
  ['#6d4c31', 5], ['#5b3a27', 5.5], ['#7c6142', 3.2], ['#472f20', 4.5], ['#662d25', 3.2], ['#4f211d', 3],
  ['#39432f', 2], ['#2d3742', 1.5], ['#34281f', 3.5], ['#5d5139', 1.8], ['#9b8a68', 1.3], ['#8a7250', 2],
];
const much = LEATHER.reduce((a, [, m]) => a + m, 0);
const THINNEST = 0.018;

/** Fills whatever is left of the shelves with old books, none of which has a title yet. */
export function oldBooks(taken: Taken[]): Old[] {
  const random = dice(1913);
  const books: Old[] = [];
  const turn = new THREE.Quaternion();
  const tip = new THREE.Quaternion();
  const upright = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(0, 0, 1);

  for (const row of rows) {
    const busy = taken.filter((t) => t.row === row);
    turn.setFromAxisAngle(upright, facing(row));
    // Whoever filled this shelf had a favourite bookbinder.
    for (const [from, to] of row.gaps) {
      let u = from + 0.003;
      const end = to - 0.003;
      while (u < end - THINNEST) {
        // Books come in ones and in sets, and a set wears the same coat.
        const many = random() < 0.62 ? 3 + Math.floor(random() * 11) : 1 + Math.floor(random() * 2);
        const wide = Math.min(THINNEST + random() ** 1.6 * 0.044, end - u - 0.0005);
        const high = 0.2 + random() ** 0.8 * 0.145;
        const deep = 0.17 + random() * 0.09;
        let pick = random() * much;
        const [hex] = LEATHER.find(([, m]) => (pick -= m) <= 0) ?? LEATHER[0]!;
        const tone = 0.78 + random() * 0.4;
        const colour = linear(hex).map((v) => v * tone);
        const coat: [number, number, number] = [random(), random(), random() ** 0.8];
        for (let k = 0; k < many && u + wide < end; k++) {
          const next = busy.find((t) => u + wide > t.from && u < t.to);
          if (next) {
            u = next.to;
            break;
          }
          const out = -SET_BACK + (many > 1 ? 0.004 : 0.014) * (random() - 0.5);
          // Now and then there is a gap, and the last book before it leans into the space.
          const gap = random() < 0.014 && u + wide + 0.2 < end && !busy.some((t) => u + wide + 0.2 > t.from && u < t.to) ? 0.06 + random() * 0.09 : 0;
          const lean = gap ? -Math.asin(Math.min(0.32, gap / high)) * 0.9 : 0;
          tip.setFromAxisAngle(forward, lean);
          const at = row.wall.at(u + wide / 2 + (gap ? Math.cos(lean) * 0.002 : 0), row.foot, out);
          const worn = 0.93 + random() * 0.14;
          books.push({
            matrix: new THREE.Matrix4().compose(new THREE.Vector3(...at), turn.clone().multiply(tip), new THREE.Vector3(wide - 0.0012, high, deep)),
            share: shareOf(row, u, u + wide, high),
            colour: colour.map((v) => v * worn) as [number, number, number],
            book: [coat[0], coat[1], coat[2], high],
            near: busy.length > 0 || (row.wall.id === 'north' && row.level === 0 && u > 4.6 && u < 11.4),
          });
          u += wide + gap + random() * 0.0012;
        }
      }
    }
  }
  return books;
}
