import * as THREE from 'three';
import { moved } from './shapes.ts';
import { skinOf, type Skin, type SkinName } from './skins.ts';

/**
 * The plan of a room: everything in it that never moves, in metres.
 *
 * Most of it is boxes. Whatever is turned, carved or bent is a piece: a shape with a corner wherever
 * light should be measured. The browser builds the room from its plan, and `scripts/bake.ts` uses the
 * same plan to work out how light settles in it.
 *
 * x runs from west to east, y is up and z comes towards the visitor, who stands in the south and
 * looks north. All rooms of the house share x and z, so a door in one is a door in the other. But
 * everybody has the floor they stand on at y = 0, upstairs as well: `Room.floor` says how high that is.
 */

export type Vec = [x: number, y: number, z: number];

/** Sides of a box: west, east, underneath, on top, north, south. */
export const SIDES = ['x', 'X', 'y', 'Y', 'z', 'Z'] as const;
export type Side = (typeof SIDES)[number];

export interface Box {
  at: Vec;
  size: Vec;
  /** Radians around its own upright axis. */
  turn: number;
  /** The sides anybody can see. */
  sides: Side[];
  skin: Skin;
  /** The way the grain runs: 0 for x, 1 for y, 2 for z. Along its longest side, unless told otherwise. */
  along: 0 | 1 | 2;
  /** Points of light measured per metre. */
  fine: number;
  /** Stops the light, but is not drawn. */
  ghost: boolean;
  /** How much of the light it gives back, if that is not what its skin does. */
  white?: number;
  /** Sides deep in a shelf. They are drawn with the light of the front, dimmed. */
  dim: Side[];
  /** Something for the browser to know it by. */
  tag?: string;
}

type Some = Partial<Omit<Box, 'at' | 'size' | 'sides' | 'dim' | 'skin'>> & { sides: string; dim?: string; skin?: Skin | SkinName };

/** A shape that is not a box, already where it belongs. */
export interface Piece {
  shape: THREE.BufferGeometry;
  skin: Skin;
  along: 0 | 1 | 2;
  /** The number of its first corner among the points. */
  first: number;
  tag?: string;
}

/** A point where light is measured, and which way it faces. */
export interface Point {
  at: Vec;
  normal: Vec;
}

/** Something that gives light, for `scripts/bake.ts`. `power` is how strong it is next to others of its kind. */
export type Source = { power?: number } & (
  /** Daylight through a round hole overhead. */
  | { kind: 'disc'; at: Vec; r: number }
  /** A flat rectangle that shines one way: a window, a skylight, a screen. `points` is how finely it is looked at. */
  | { kind: 'pane'; at: Vec; across: Vec; up: Vec; points: [number, number] }
  /** A strip of light along x or z. */
  | { kind: 'strip'; from: Vec; along: 0 | 2; length: number; face: Vec }
  /** A lamp with a shade: most of the light goes down, and a little goes up. */
  | { kind: 'shade'; at: Vec }
  /** A bare globe, which shines everywhere. */
  | { kind: 'globe'; at: Vec }
);

/** A hole the sun comes through: a round or a square one in the roof, or windows in the wall to the west or the east. */
export type Opening =
  | { kind: 'round'; at: Vec; r: number }
  | { kind: 'flat'; at: Vec; wide: number; deep: number }
  /** One window, or a row of an odd number of them. `at` is the middle one, and they are so far `apart`. */
  | { kind: 'window'; at: Vec; wide: number; high: number; many?: number; apart?: number };

/** One of the six values the sheet keeps for every point: which light, and whether it is on its way for the first time. */
export type Channel = [light: number, part: 'all' | 'direct' | 'bounced'];
export const CHANNELS = 6;

/** Where the light of one side of one box is kept. */
export interface Patch {
  box: number;
  side: Side;
  /** Its place in the sheet of light, in points. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Which way a side runs: the first axis goes across its patch, the second one up. */
export const AXES: Record<Side, [across: 0 | 2, up: 1 | 2]> = { x: [2, 1], X: [2, 1], y: [0, 2], Y: [0, 2], z: [0, 1], Z: [0, 1] };

/** How wide a sheet of light is, in points. */
export const SHEET = 1024;

export interface Walls {
  west: number;
  east: number;
  north: number;
  south: number;
  top: number;
}

/** What a room needs besides the things in it. */
export interface Fittings {
  walls: Walls;
  /** Boxes with holes in them, like the roof, by their tag: whether there is nothing at this point. */
  holes: Record<string, (at: Vec) => boolean>;
  /** Kinds of light that can be brighter or darker on their own. The first is the sky. */
  lights: Source[][];
  /** What the sheet keeps of them. Six at the most. */
  channels: Channel[];
  /** Things that move are lit by how the light is at one point. Only `scripts/bake.ts` asks where those are. */
  probes: () => Record<string, Vec>;
}

export class Plan {
  readonly boxes: Box[] = [];
  readonly pieces: Piece[] = [];
  /** How many points there are: the corners of all pieces, and single spots. */
  many = 0;
  private readonly spots = new Map<number, Point>();
  readonly patches: Patch[] = [];
  /** Finds a patch by box number and side. */
  readonly patchOf = new Map<string, Patch>();
  /** The row of the sheet where the points begin, and how high the sheet has to be. */
  row = 0;
  high = 0;
  walls!: Walls;
  holes!: Fittings['holes'];
  lights!: Source[][];
  channels!: Channel[];
  probes!: Fittings['probes'];
  /** What a thing is made of when nobody says otherwise. */
  private skin: SkinName;

  constructor(skin: SkinName) {
    this.skin = skin;
  }

  private keep(at: Vec, size: Vec, turn: number, fine: number, { sides, dim = '', skin, ...more }: Some): number {
    const made = skinOf(skin ?? this.skin);
    const long = size.indexOf(Math.max(...size)) as 0 | 1 | 2;
    this.boxes.push({ at, size, turn, fine, ghost: false, along: long, ...more, skin: made, sides: [...sides] as Side[], dim: [...dim] as Side[] });
    return this.boxes.length - 1;
  }

  /** Adds a box from one corner to the opposite one, and says which number it got. */
  box(a: Vec, b: Vec, some: Some): number {
    return this.keep(a.map((v, i) => (v + b[i]!) / 2) as Vec, a.map((v, i) => Math.abs(b[i]! - v)) as Vec, 0, 3, some);
  }

  /** Adds a box around its own middle, turned with the piece of furniture it belongs to. */
  part(x: number, z: number, turn: number, [dx, y, dz]: Vec, size: Vec, some: Some): number {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    return this.keep([x + dx * cos + dz * sin, y, z - dx * sin + dz * cos], size, turn, 6, some);
  }

  /** Adds a shape, moved to `at` and turned. Every corner of it has its light measured. */
  piece(shape: THREE.BufferGeometry, at: Vec, { skin, turn = 0, along = 1, tag }: { skin?: Skin | SkinName; turn?: number; along?: 0 | 1 | 2; tag?: string } = {}): Piece {
    const it: Piece = { shape: moved(shape, at, turn), skin: skinOf(skin ?? this.skin), along, first: this.many, tag };
    this.many += shape.attributes.position!.count;
    this.pieces.push(it);
    return it;
  }

  /** Measures the light at one spot, for small things there are many of. Says which number it got. */
  spot(at: Vec, normal: Vec): number {
    this.spots.set(this.many, { at, normal });
    return this.many++;
  }

  /** All the points. Only `scripts/bake.ts` has to know where they are, so nobody else pays for the list. */
  points(): Point[] {
    const all: Point[] = [];
    this.spots.forEach((spot, i) => (all[i] = spot));
    for (const { shape: { attributes: { position: p, normal: n } }, first } of this.pieces)
      for (let i = 0; i < p!.count; i++) all[first + i] = { at: [p!.getX(i), p!.getY(i), p!.getZ(i)], normal: [n!.getX(i), n!.getY(i), n!.getZ(i)] };
    return all;
  }

  /** Once everything is in, every side and every point gets its place in the sheet of light. */
  finish(fittings: Fittings): this {
    Object.assign(this, fittings);
    this.boxes.forEach((b, i) => {
      for (const side of b.sides) {
        const [across, up] = AXES[side];
        const points = (axis: number) => Math.min(SHEET - 2, Math.max(b.tag === 'books' ? 4 : 1, Math.ceil(b.size[axis]! * b.fine)));
        const patch = { box: i, side, x: 0, y: 0, w: points(across), h: points(up) };
        this.patches.push(patch);
        this.patchOf.set(i + side, patch);
      }
    });
    // Packed in rows, tallest first, with a point of margin all around.
    let x = 0;
    let y = 0;
    let tall = 0;
    for (const p of [...this.patches].sort((a, b) => b.h - a.h || b.w - a.w)) {
      if (x + p.w + 2 > SHEET) {
        x = 0;
        y += tall;
        tall = 0;
      }
      p.x = x + 1;
      p.y = y + 1;
      x += p.w + 2;
      tall = Math.max(tall, p.h + 2);
    }
    this.row = y + tall;
    this.high = Math.ceil((this.row + Math.ceil(this.many / SHEET)) / 4) * 4;
    return this;
  }
}
