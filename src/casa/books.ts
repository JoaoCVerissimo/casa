import * as THREE from 'three';
import { dice } from '../lib/dice';
import type { Vec } from './plan';
import { linear } from './skins';

/** Books, and how they stand on a shelf. */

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

/** So many numbers for every book, the way the graphics card wants to have them. `book` is a seed, a label, gold, and how high it is: see `BOUND` in `lit.ts`. */
const EACH = { matrix: 16, share: 4, colour: 3, book: 4 } as const;
/** A lot of books, one after the other. */
export type Lot = Record<keyof typeof EACH, Float32Array> & { many: number };

const lotOf = (most: number): Lot => ({ many: 0, matrix: new Float32Array(most * EACH.matrix), share: new Float32Array(most * EACH.share), colour: new Float32Array(most * EACH.colour), book: new Float32Array(most * EACH.book) });
/** Without the space that was left. */
const packed = ({ many, matrix, share, colour, book }: Lot): Lot =>
  ({ many, matrix: matrix.slice(0, many * EACH.matrix), share: share.slice(0, many * EACH.share), colour: colour.slice(0, many * EACH.colour), book: book.slice(0, many * EACH.book) });

/** What bookbinders had, and how much they liked it. */
const LEATHER: [colour: string, much: number][] = [
  ['#6d4c31', 5], ['#5b3a27', 5.5], ['#7c6142', 3.2], ['#472f20', 4.5], ['#662d25', 3.2], ['#4f211d', 3],
  ['#39432f', 2], ['#2d3742', 1.5], ['#34281f', 3.5], ['#5d5139', 1.8], ['#9b8a68', 1.3], ['#8a7250', 2],
];
const much = LEATHER.reduce((a, [, m]) => a + m, 0);
const THINNEST = 0.018;

/** One board with space for books on it. Everything along it is in metres, from left to right for whoever stands in front of it. */
export interface Board {
  /** Where books fit, between one upright and the next. */
  gaps: readonly (readonly [from: number, to: number])[];
  /** How high the space above it is. */
  clear: number;
  /** Which way the books look: 0 is to the south, and a quarter turn from there to the east. */
  turn: number;
  /** A point on it, so far along, and so far out from where the spines usually are. */
  at(along: number, out: number): Vec;
  /** A book's share of the light on it: a corner in the sheet, and how far it reaches from there. */
  share(from: number, to: number, high: number): readonly [number, number, number, number];
  /** What stands there already. */
  taken?: readonly { from: number; to: number }[];
  /** Whether somebody will see what stands here from close by. */
  near?(along: number): boolean;
}

/** Fills shelves with old books, none of which has a title yet. The ones that nobody will see from close by come in a lot of their own. */
export function fill(boards: readonly Board[], seed: number): { near: Lot; far: Lot } {
  const random = dice(seed);
  const most = Math.ceil(boards.reduce((sum, { gaps }) => sum + gaps.reduce((a, [from, to]) => a + to - from, 0), 0) / THINNEST);
  const [near, far] = [lotOf(boards.some((b) => b.near) ? Math.ceil(most / 8) : 0), lotOf(most)];

  for (const board of boards) {
    const busy = board.taken ?? [];
    const [c, s] = [Math.cos(board.turn), Math.sin(board.turn)];
    // Whoever filled this shelf had a favourite bookbinder.
    for (const [from, to] of board.gaps) {
      let u = from + 0.003;
      const end = to - 0.003;
      while (u < end - THINNEST) {
        // Books come in ones and in sets, and a set wears the same coat.
        const many = random() < 0.62 ? 3 + Math.floor(random() * 11) : 1 + Math.floor(random() * 2);
        const wide = Math.min(THINNEST + random() ** 1.6 * 0.044, end - u - 0.0005);
        const high = Math.min(0.2 + random() ** 0.8 * 0.145, board.clear - 0.012);
        const deep = 0.17 + random() * 0.09;
        let pick = random() * much;
        const [hex] = LEATHER.find(([, m]) => (pick -= m) <= 0) ?? LEATHER[0]!;
        const tone = 0.78 + random() * 0.4;
        const [r, g, b] = linear(hex);
        const seed = random();
        const label = random();
        const gold = random() ** 0.8;
        for (let k = 0; k < many && u + wide < end; k++) {
          const next = busy.find((t) => u + wide > t.from && u < t.to);
          if (next) {
            u = next.to;
            break;
          }
          const out = (many > 1 ? 0.004 : 0.014) * (random() - 0.5);
          // Now and then there is a gap, and the last book before it leans into the space.
          const gap = random() < 0.014 && u + wide + 0.2 < end && !busy.some((t) => u + wide + 0.2 > t.from && u < t.to) ? 0.06 + random() * 0.09 : 0;
          const lean = gap ? -Math.asin(Math.min(0.32, gap / high)) * 0.9 : 0;
          const cos = Math.cos(lean);
          const sin = Math.sin(lean);
          const at = board.at(u + wide / 2 + (gap ? cos * 0.002 : 0), out);
          const worn = tone * (0.93 + random() * 0.14);
          const lot = board.near?.(u) ? near : far;
          const i = lot.many++;
          const w = wide - 0.0012;
          // Leaning first, and then turned to face the room.
          const { matrix, share, colour, book } = lot;
          const m = i * EACH.matrix;
          matrix[m] = w * c * cos;
          matrix[m + 1] = w * sin;
          matrix[m + 2] = -w * s * cos;
          matrix[m + 4] = -high * c * sin;
          matrix[m + 5] = high * cos;
          matrix[m + 6] = high * s * sin;
          matrix[m + 8] = deep * s;
          matrix[m + 10] = deep * c;
          matrix[m + 12] = at[0];
          matrix[m + 13] = at[1];
          matrix[m + 14] = at[2];
          matrix[m + 15] = 1;
          share.set(board.share(u, u + wide, high), i * EACH.share);
          colour[i * 3] = r * worn;
          colour[i * 3 + 1] = g * worn;
          colour[i * 3 + 2] = b * worn;
          book[i * 4] = seed;
          book[i * 4 + 1] = label;
          book[i * 4 + 2] = gold;
          book[i * 4 + 3] = high;
          u += wide + gap + random() * 0.0012;
        }
      }
    }
  }
  return { near: packed(near), far: packed(far) };
}

/** Puts a lot of books into something that draws many of them. It is made of `bookShape`, and `made({ bound: true })`. */
export function put(books: THREE.InstancedMesh, lot: Lot): void {
  books.geometry.setAttribute('sheet', new THREE.InstancedBufferAttribute(lot.share, 4));
  books.geometry.setAttribute('book', new THREE.InstancedBufferAttribute(lot.book, 4));
  books.instanceMatrix = new THREE.InstancedBufferAttribute(lot.matrix, 16);
  books.instanceColor = new THREE.InstancedBufferAttribute(lot.colour, 3);
  books.count = lot.many;
}
