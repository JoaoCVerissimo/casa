/**
 * The plan of a room: everything in it that never moves, as boxes, in metres.
 *
 * The browser builds the room from its plan, and `scripts/bake.ts` uses the same boxes to work out
 * how light settles in it. x runs from west to east, y is up and z comes towards the visitor, who
 * stands in the south and looks north. All rooms of the house share one set of coordinates, so a
 * door in one is a door in the other.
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
  /** Points of light measured per metre. */
  fine: number;
  /** Stops the light, but is not drawn. */
  ghost: boolean;
  /** How much of the light it gives back. */
  white: number;
  /** Sides deep in a shelf. They are drawn with the light of the front, dimmed. */
  dim: Side[];
  /** Something for the browser to know it by. */
  tag?: string;
}

type Some = Partial<Omit<Box, 'at' | 'size' | 'sides' | 'dim'>> & { sides: string; dim?: string };

/** Something that gives light, for `scripts/bake.ts`. */
export type Source =
  /** Daylight through a round hole overhead. */
  | { kind: 'disc'; at: Vec; r: number }
  /** A flat rectangle that shines one way: a window, a skylight, a screen. `points` is how finely it is looked at. */
  | { kind: 'pane'; at: Vec; across: Vec; up: Vec; points: [number, number] }
  /** A strip of light along x or z. */
  | { kind: 'strip'; from: Vec; along: 0 | 2; length: number; face: Vec }
  /** A lamp with a shade: most of the light goes down, and a little goes up. */
  | { kind: 'shade'; at: Vec };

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

/** What a room needs besides its boxes. */
export interface Fittings {
  walls: Walls;
  /** Whether daylight comes through the roof at this point. */
  open(x: number, z: number): boolean;
  /** Up to four kinds of light that can be brighter or darker on their own. The first is the sky. */
  sources: Source[][];
  /** Things that are not boxes are lit by how the light is at one point. */
  probes: Record<string, Vec>;
}

export class Plan {
  readonly boxes: Box[] = [];
  readonly patches: Patch[] = [];
  /** Finds a patch by box number and side. */
  readonly patchOf = new Map<string, Patch>();
  /** How high the sheet of light has to be. */
  high = 0;
  walls!: Walls;
  open!: Fittings['open'];
  sources!: Source[][];
  probes!: Fittings['probes'];

  /** Adds a box from one corner to the opposite one, and says which number it got. */
  box(a: Vec, b: Vec, { sides, dim = '', ...more }: Some): number {
    const at = a.map((v, i) => (v + b[i]!) / 2) as Vec;
    const size = a.map((v, i) => Math.abs(b[i]! - v)) as Vec;
    this.boxes.push({ at, size, turn: 0, fine: 3, ghost: false, white: 0.88, ...more, sides: [...sides] as Side[], dim: [...dim] as Side[] });
    return this.boxes.length - 1;
  }

  /** Adds a box around its own middle, turned with the piece of furniture it belongs to. */
  part(x: number, z: number, turn: number, [dx, y, dz]: Vec, size: Vec, { sides, dim = '', ...more }: Some): number {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    this.boxes.push({
      at: [x + dx * cos + dz * sin, y, z - dx * sin + dz * cos],
      size, turn, fine: 6, ghost: false, white: 0.88, ...more, sides: [...sides] as Side[], dim: [...dim] as Side[],
    });
    return this.boxes.length - 1;
  }

  /** Once everything is in, every side gets its place in the sheet of light. */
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
    this.high = Math.ceil((y + tall) / 4) * 4;
    return this;
  }
}
