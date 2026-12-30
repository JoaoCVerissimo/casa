/** The plan of the games room. See `src/casa/plan.ts` for how plans work. Run `pnpm bake games` after changing it. */
import * as THREE from 'three';
import { armchair, chesterfield, from, palm } from '../casa/furniture.ts';
import { DOORS, FURTHER, WALL } from '../casa/house.ts';
import { joinery } from '../casa/joinery.ts';
import { Plan, type Opening, type Source, type Vec } from '../casa/plan.ts';
import { ball, bent, cushion, inward, knob, rod, sawn, stepped, turned } from '../casa/shapes.ts';
import type { Skin } from '../casa/skins.ts';
import { dice } from '../lib/dice.ts';
import { SIZE } from './pinball/board.ts';
import { BALL, BED, CORNER, POCKETS, SIDE } from './pool/physics.ts';

export const plan = new Plan('walnut');
const box = plan.box.bind(plan);
const part = plan.part.bind(plan);
const piece = plan.piece.bind(plan);
type Some = Parameters<typeof box>[2];
const ALL = 'xXyYzZ';

/** Mahogany, in three shades. */
export const WOOD: Skin = { colour: '#643829', grain: 'straight', depth: 0.5, gloss: 0.46 };
export const DARK: Skin = { colour: '#43271c', grain: 'straight', depth: 0.45, gloss: 0.36 };
export const PANEL: Skin = { colour: '#724431', grain: 'figured', depth: 0.6, gloss: 0.5 };
export const OAK: Skin = { colour: '#7b593c', grain: 'straight', depth: 0.5, gloss: 0.56 };
/** What the walls are covered with. The browser prints a pattern on it, see `patterns.ts`. */
export const PAPER: Skin = { colour: '#34493a', grain: 'leather', depth: 0.1, gloss: 0.05 };
const PLASTER: Skin = { colour: '#d6c5a0', grain: 'mottled', depth: 0.04, gloss: 0 };
export const GILT: Skin = { colour: '#ad8746', grain: 'mottled', depth: 0.14, gloss: 0.62, metal: true };
export const CLOTH: Skin = { colour: '#2c6a49', grain: 'leather', depth: 0.1, gloss: 0 };
const VELVET: Skin = { colour: '#6b2620', grain: 'leather', depth: 0.3, gloss: 0 };
const HIDE: Skin = { colour: '#6b3a25', grain: 'leather', depth: 0.42, gloss: 0.5 };
const OXBLOOD: Skin = { colour: '#692a22', grain: 'leather', depth: 0.38, gloss: 0.42 };
export const IVORY: Skin = { colour: '#e3d3ac', grain: 'mottled', depth: 0.05, gloss: 0.5 };
const BLACK: Skin = { colour: '#120e0b', grain: 'mottled', depth: 0.06, gloss: 0.1 };
const LEAF: Skin = { colour: '#49583b', grain: 'mottled', depth: 0.3, gloss: 0.16 };
/** The lacquer the pinball machine came in. */
const LACQUER: Skin = { colour: '#8a2c20', grain: 'mottled', depth: 0.1, gloss: 0.6 };
const CREAM: Skin = { colour: '#dcc794', grain: 'mottled', depth: 0.05, gloss: 0.5 };

/** The middle of the room is right behind its door. */
export const X = DOORS.games.x;
export const ROOM = { west: X - 5.2, east: X + 5.2, north: -20.7, south: WALL.back, top: 4.2 } as const;
const { west, east, north, south, top } = ROOM;
const { along, casement, cornice, doors, knobs, panelled, wayBack } = joinery(plan, ROOM, { wood: WOOD, dark: DARK, panel: PANEL });
export { knobs };
/** How high the panelling goes. */
const RAIL = 1.3;

/** Two wide windows in the west, for the evening. */
export const WINDOW = { half: 0.86, sill: 0.8, top: 3.0, deep: 0.32, apart: 4.4 } as const;
export const WINDOWS = [-17.9, -13.5] as const;
const inWindow = (z: number, y: number) => WINDOWS.some((c) => Math.abs(z - c) < WINDOW.half) && y > WINDOW.sill && y < WINDOW.top;
const MIDDLE = (WINDOW.sill + WINDOW.top) / 2;
export const OPENINGS: Opening[] = WINDOWS.map((z) => ({ kind: 'window', at: [west, MIDDLE, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill }));

/* The shell ----------------------------------------------------------------------------------- */

box([west - 0.5, -0.1, north - 0.2], [east + 0.2, 0, south + 0.4], { sides: 'Y', fine: 7, skin: OAK, tag: 'floor' });
box([west, 0, north - 0.02], [east, top, north], { sides: 'Z', fine: 6, skin: PAPER, tag: 'north' });
box([west - 0.02, 0, north], [west, top, south], { sides: 'X', fine: 5, skin: PAPER, tag: 'west' });
box([east, 0, north], [east + 0.02, top, south], { sides: 'x', fine: 5, skin: PAPER, tag: 'east' });
box([west, 0, south], [east, top, south + 0.02], { sides: 'z', fine: 3, skin: PAPER, tag: 'south' });
box([west, top, north], [east, top + 0.06, south], { sides: 'y', fine: 4, skin: PLASTER, tag: 'ceiling' });
cornice();

/** Beams across, and two along the room. Between them, the plaster has a frame of its own. */
const ACROSS = [-18.4, -16.1, -13.8, -11.5] as const;
{
  const [half, deep] = [0.12, 0.26];
  for (const z of ACROSS) {
    box([west, top - deep, z - half], [east, top, z + half], { sides: 'yzZ', fine: 4, skin: WOOD });
    box([west, top - deep - 0.028, z - 0.065], [east, top - deep, z + 0.065], { sides: 'yzZ', fine: 4, skin: DARK });
  }
  const ends = [north, ...ACROSS, south];
  const sides = [west, X - 1.75, X + 1.75, east];
  for (const x of sides.slice(1, 3))
    for (let i = 0; i + 1 < ends.length; i++) {
      const [a, b] = [ends[i]! + (i ? half : 0), ends[i + 1]! - (i + 2 < ends.length ? half : 0)];
      box([x - 0.09, top - 0.2, a], [x + 0.09, top, b], { sides: 'yxX', fine: 4, skin: WOOD });
      box([x - 0.05, top - 0.222, a], [x + 0.05, top - 0.2, b], { sides: 'yxX', fine: 4, skin: DARK });
    }
  for (let k = 0; k < 3; k++)
    for (let i = 0; i + 1 < ends.length; i++) {
      const [c, d] = [sides[k]! + (k ? 0.09 : 0.17), sides[k + 1]! - (k < 2 ? 0.09 : 0.17)];
      const [a, b] = [ends[i]! + (i ? half : 0.17), ends[i + 1]! - (i + 2 < ends.length ? half : 0.17)];
      for (const [inset, wide, low, skin] of [[0, 0.07, 0.09, DARK], [0.3, 0.035, 0.022, PLASTER]] as const) {
        const [p, q, r, s] = [c + inset, d - inset, a + inset, b - inset];
        box([p, top - low, r], [q, top, r + wide], { sides: 'yZ', fine: 3, skin });
        box([p, top - low, s - wide], [q, top, s], { sides: 'yz', fine: 3, skin });
        box([p, top - low, r + wide], [p + wide, top, s - wide], { sides: 'yX', fine: 3, skin });
        box([q - wide, top - low, r + wide], [q, top, s - wide], { sides: 'yx', fine: 3, skin });
      }
    }
}

/* The windows in the west --------------------------------------------------------------------- */

{
  const { half } = WINDOW;
  const edges = [north, ...WINDOWS.flatMap((c) => [c - half - 0.13, c + half + 0.13]), south];
  for (let i = 0; i < edges.length; i += 2) panelled(edges[i]!, edges[i + 1]!, along('west'), RAIL);
  for (const c of WINDOWS) casement(c, WINDOW, VELVET);
}
panelled(north, south, along('east'), RAIL);
wayBack(X, RAIL);

/* The wall in the north ------------------------------------------------------------------------ */

/** What is built in on the left goes up to here. */
export const SHELF = { west: west + 0.1, east: X - 2.05, deep: 0.42, low: 0.92, top: 2.96 } as const;
panelled(SHELF.east, east, along('north'), RAIL);

/** Tiles, blue on white, above a sofa for whoever only wants to watch. What is painted on them is up to `patterns.ts`. */
export const TILES = { x: X, y: 2.22, wide: 2.24, high: 1.4 } as const;
/** A poster behind glass, from when the tram was new. */
export const PRINTS = [{ x: X + 4.0, y: 2.72, wide: 0.74, high: 0.98 }] as const;
const framed = (x: number, y: number, wide: number, high: number, tag: string, skin: Skin | 'paper') => {
  box([x - wide / 2, y - high / 2, north], [x + wide / 2, y + high / 2, north + 0.018], { sides: 'Z', fine: 9, skin, tag });
  for (const [t, less, out, wood] of [[0.018, 0, 0.036, GILT], [0.085, 0.018, 0.056, WOOD]] as const) {
    const [w, h] = [wide / 2 + less, high / 2 + less];
    for (const s of [-1, 1]) {
      box([x - w - t, y + s * h, north], [x + w + t, y + s * (h + t), north + out], { sides: 'xXyYZ', fine: 7, skin: wood });
      box([x + s * w, y - h, north], [x + s * (w + t), y + h, north + out], { sides: 'xXZ', fine: 7, skin: wood, along: 1 });
    }
  }
};
framed(TILES.x, TILES.y, TILES.wide, TILES.high, 'tiles', 'paper');
PRINTS.forEach(({ x, y, wide, high }, i) => framed(x, y, wide, high, `print ${i}`, 'paper'));
chesterfield(plan, { x: X, z: north + 0.66, turn: 0 }, HIDE, 2.2);

export const CLOCK = { x: X, y: 3.36, r: 0.235 } as const;

/**
 * The part of the bookcase on the left is a door, and this is what everything on it is called. It hangs on the left, sinks
 * back a little, and then swings into the wall. As long as it is shut, nobody can tell: its light is measured in place.
 */
export const CASE = 'case';
export const HINGE = { x: FURTHER.backroom.x - FURTHER.backroom.wide / 2, z: FURTHER.backroom.front, sinks: 0.17 } as const;
/** Everything that gets built in there goes along when it opens. */
const onDoor = (build: () => void) => {
  const [boxes, pieces] = [plan.boxes.length, plan.pieces.length];
  build();
  for (const it of [...plan.boxes.slice(boxes), ...plan.pieces.slice(pieces)]) it.tag = CASE;
};
/** Three old books. The red one is loose, and whoever pulls it finds out what it is for. */
export const LOOSE = { x: FURTHER.backroom.x + 0.075, y: 1.94, z: north + 0.262, wide: 0.05, high: 0.29, deep: 0.2, low: 1.96, top: 2.4 } as const;

/** Shelves for games that have not moved in yet, and the ones that are kept in a box. */
const random = dice(52);
{
  const { west: a, east: b, deep, low, top: high } = SHELF;
  const front = north + deep;
  const bays = 3;
  const wide = (b - a) / bays;
  /** From where to where the door goes, with a gap that is hardly there, and where the rest of it begins. */
  const [c, d, e] = [HINGE.x + 0.001, HINGE.x + FURTHER.backroom.wide - 0.001, a + wide - 0.02];
  const cupboard = (from: number, to: number, over = 0) => {
    box([from, 0.1, north], [to, low - 0.05, front], { sides: 'XZ', fine: 5, skin: WOOD });
    box([from, 0, north], [to, 0.1, front - 0.03], { sides: 'XZ', fine: 5, skin: DARK });
    box([from, low - 0.05, north], [to + over, low, front + 0.05], { sides: 'XyYZ', fine: 8, skin: PANEL });
  };
  cupboard(e, b, 0.03);
  onDoor(() => cupboard(c, d));
  for (let i = 1; i < bays; i++) doors(a + i * wide + 0.03, a + (i + 1) * wide - 0.03, 0.16, low - 0.1, front);
  onDoor(() => {
    const others = knobs.length;
    doors(a + 0.03, a + wide - 0.03, 0.16, low - 0.1, front);
    // All the other knobs stay where they are, so these two are part of the door.
    for (const { at } of knobs.splice(others)) piece(knob(), at, { skin: 'brass' });
  });
  // The back, the ends, and what stands between them.
  const inner = front - 0.1;
  box([e, low, north], [b, high, north + 0.02], { sides: 'Z', fine: 6, skin: DARK });
  onDoor(() => box([c, low, north], [d, high - 0.004, north + 0.02], { sides: 'Z', fine: 6, skin: DARK }));
  // What it hangs on, down to the floor, and what closes the gap to the wall.
  box([a, 0, north], [HINGE.x, low, front], { sides: 'Z', fine: 5, skin: WOOD, along: 1 });
  box([west, 0, north], [a, high + 0.16, inner], { sides: 'Z', fine: 5, skin: WOOD, along: 1 });
  for (let i = 0; i <= bays; i++) {
    const x = a + i * wide;
    box([x - (i ? 0.02 : 0), low, north], [x + (i < bays ? 0.02 : 0), high, inner], { sides: 'xXZ', fine: 6, skin: WOOD, along: 1 });
    box([x - 0.035, low, inner], [x + 0.035, high, inner + 0.02], { sides: 'xXZ', fine: 6, skin: DARK, along: 1 });
  }
  box([a, high, north], [b + 0.05, high + 0.1, inner + 0.05], { sides: 'XyYZ', fine: 5, skin: WOOD });
  box([a, high + 0.1, north], [b + 0.1, high + 0.16, inner + 0.12], { sides: 'XyYZ', fine: 5, skin: DARK });
  const boards = [low, 1.44, 1.94, 2.44];
  for (const y of boards.slice(1)) {
    box([e, y - 0.025, north], [b, y, inner + 0.012], { sides: 'yYZ', fine: 7, skin: WOOD });
    onDoor(() => box([c + 0.013, y - 0.025, north], [d - 0.013, y, inner + 0.012], { sides: 'yYZ', fine: 7, skin: WOOD }));
  }

  /** Boxes with a game in each: lying on top of each other, or standing next to each other. Lids are a bit larger than what is under them. */
  const COLOURS = ['#7d2b22', '#2f4a3a', '#23415f', '#b98f4a', '#5a3a57', '#a35a2a', '#d3c096', '#3c342c', '#6f7a4a'];
  const colour = () => ({ colour: COLOURS[Math.floor(random() * COLOURS.length)]!, grain: 'leather', depth: 0.2, gloss: 0.2 }) as const;
  const pile = (x: number, y: number, most: number) => {
    let up = y;
    const base = 0.3 + random() * 0.1;
    for (let k = 0; up < y + most - 0.04 && k < 6; k++) {
      const thick = 0.035 + random() * 0.05;
      const w = base - k * 0.012 - random() * 0.03;
      const some = colour();
      part(x, north + 0.18, (random() - 0.5) * 0.1, [0, up + thick / 2, 0], [w - 0.008, thick, 0.25], { sides: 'xXZ', fine: 8, skin: some, along: 0 });
      part(x, north + 0.18, (random() - 0.5) * 0.02, [0, up + thick * 0.72, 0.001], [w, thick * 0.5, 0.258], { sides: 'xXyYZ', fine: 8, skin: some, along: 0 });
      part(x, north + 0.18, 0, [0, up + thick * 0.72, 0.1305], [w * 0.62, thick * 0.26, 0.002], { sides: 'Z', fine: 8, skin: k % 2 ? CREAM : GILT, along: 0 });
      up += thick;
    }
  };
  const row = (x0: number, x1: number, y: number) => {
    for (let x = x0; x < x1 - 0.05; ) {
      const [thick, high2] = [0.035 + random() * 0.03, 0.27 + random() * 0.1];
      const some = colour();
      box([x, y, north + 0.04], [x + thick, y + high2, north + 0.29], { sides: 'xXYZ', fine: 7, skin: some, along: 1 });
      box([x + 0.008, y + high2 * 0.62, north + 0.29], [x + thick - 0.008, y + high2 * 0.86, north + 0.292], { sides: 'Z', fine: 7, skin: random() < 0.5 ? CREAM : GILT, along: 1 });
      x += thick + 0.003;
    }
  };
  const bay = (i: number) => a + (i + 0.5) * wide;
  onDoor(() => {
    pile(bay(0) - 0.2, boards[0]!, 0.4);
    pile(bay(0) + 0.22, boards[0]!, 0.3);
  });
  pile(bay(1), boards[2]!, 0.4);
  pile(bay(2) - 0.18, boards[1]!, 0.36);
  row(bay(2) - 0.42, bay(2) + 0.24, boards[2]!);
  onDoor(() => row(bay(0) - 0.36, bay(0) + 0.2, boards[1]!));
  pile(bay(1) + 0.12, boards[3]!, 0.3);
  row(bay(2) - 0.4, bay(2) - 0.06, boards[3]!);
  // A folding board for backgammon, two cups for somebody who has won something, and dice from a time when they were cut out of bone.
  part(bay(1), north + 0.2, 0.05, [0, boards[0]! + 0.2, 0], [0.42, 0.4, 0.05], { sides: ALL, fine: 9, skin: PANEL });
  part(bay(1), north + 0.2, 0.05, [0, boards[0]! + 0.2, 0.026], [0.36, 0.34, 0.004], { sides: 'xXyYZ', fine: 9, skin: GILT });
  part(bay(1), north + 0.2, 0.05, [0, boards[0]! + 0.2, 0.029], [0.345, 0.325, 0.004], { sides: 'xXyYZ', fine: 9, skin: DARK });
  const cup = (x: number, y: number, s: number) => {
    piece(stepped(([[0.045, 0], [0.047, 0.02], [0.03, 0.03], [0.011, 0.045], [0.009, 0.075], [0.016, 0.085], [0.045, 0.11], [0.062, 0.15], [0.066, 0.2], [0.069, 0.205]] as [number, number][]).map(([r, u]) => [r * s, u * s]), 26), [x, y, north + 0.2], { skin: 'brass' });
    for (const k of [-1, 1]) piece(bent([[k * 0.056 * s, 0.125 * s, 0], [k * 0.098 * s, 0.14 * s, 0], [k * 0.1 * s, 0.185 * s, 0], [k * 0.064 * s, 0.19 * s, 0]], 0.0045 * s, 14, 6), [x, y, north + 0.2], { skin: 'brass' });
  };
  cup(bay(1) - 0.24, boards[1]!, 1.35);
  cup(bay(1) + 0.02, boards[1]!, 1.05);
  onDoor(() => {
    cup(bay(0) + 0.3, boards[2]!, 1.2);
    for (const [dx, turn, size] of [[-0.3, 0.4, 0.09], [-0.17, -0.2, 0.09], [-0.24, 0.9, 0.07]] as const) part(bay(0) + dx, north + 0.2, turn, [0, boards[2]! + size / 2, 0], [size, size, size], { sides: ALL, fine: 24, skin: IVORY });
  });
}

/** The cues that nobody is playing with, and above them a board to keep count on. */
export const RACK = { x: X + 2.42, half: 0.44, low: 0.32, high: 1.62 } as const;
{
  const { x, half, low, high } = RACK;
  box([x - half - 0.05, low - 0.1, north], [x + half + 0.05, low, north + 0.17], { sides: 'xXyYZ', fine: 9, skin: DARK });
  box([x - half - 0.05, high, north], [x + half + 0.05, high + 0.09, north + 0.11], { sides: 'xXyYZ', fine: 9, skin: DARK });
  box([x - half - 0.07, high + 0.09, north], [x + half + 0.07, high + 0.115, north + 0.14], { sides: 'xXyYZ', fine: 9, skin: PANEL });
  for (let i = 0; i < 6; i++) {
    const dx = ((i + 0.5) / 6 - 0.5) * 2 * half;
    if (i === 2) continue;
    // Thick below, where one holds it, and hardly wider than a finger at the top.
    piece(rod([0, 0, 0], [0, 0.62, -0.012], 0.0142, 12, 0.0112, 3), [x + dx, low, north + 0.105], { skin: i % 2 ? DARK : 'dark' });
    piece(rod([0, 0.62, -0.012], [0, 1.44, -0.03], 0.0112, 12, 0.0062, 5), [x + dx, low, north + 0.105], { skin: CREAM });
    piece(rod([0, 1.44, -0.03], [0, 1.456, -0.0304], 0.0064, 10), [x + dx, low, north + 0.105], { skin: 'brass' });
  }
}
/** Two rows of numbers, and a brass hand on each. */
export const MARKER = { x: RACK.x, y: 2.12, wide: 0.94, high: 0.3 } as const;
framed(MARKER.x, MARKER.y, MARKER.wide, MARKER.high, 'marker', DARK);
for (const [dy, dx] of [[0.062, -0.17], [-0.062, 0.21]] as const) piece(sawn([[-0.02, 0.05], [0.02, 0.05], [0, 0]], 0.006), [MARKER.x + dx, MARKER.y + dy - 0.05, north + 0.026], { skin: 'brass' });

/* The billiard table --------------------------------------------------------------------------- */

/** Its middle, and how high the cloth is. Along the table is along x, and what is far away for whoever stands in the south is far away in `pool/physics.ts` as well. */
export const TABLE = { x: X, z: -16.66, bed: 0.8 } as const;
/** From the cushion to the outer edge of the wood. */
export const BANK = 0.17;
/** What balls can disappear behind: the cushions, and the wood around them. */
export const HIDES: THREE.BufferGeometry[] = [];
const hides = (g: THREE.BufferGeometry, [x, y, z]: Vec): THREE.BufferGeometry => {
  HIDES.push(g.clone().translate(x, y, z));
  return g;
};
{
  const { x, z, bed } = TABLE;
  const [L, W] = [BED.long / 2, BED.wide / 2];
  const at: Vec = [x, 0, z];
  box([x - L - 0.1, bed - 0.03, z - W - 0.1], [x + L + 0.1, bed, z + W + 0.1], { sides: 'Y', fine: 16, skin: CLOTH, tag: 'cloth' });
  // Rubber under the same cloth. Its ends are cut the way the ball meets them, see EDGES.
  const nose = 0.037;
  const lying = (outline: [number, number][], high: number, bevel = 0) => sawn(outline, high, bevel).rotateX(-Math.PI / 2);
  const jaw = ([px, py]: [number, number], angle: number, deep: number, way: 'up' | 'out'): [number, number] => {
    const a = (angle * Math.PI) / 180;
    const far = deep / (way === 'up' ? Math.sin(a) : Math.cos(a));
    return [px + Math.cos(a) * far, py + Math.sin(a) * far];
  };
  /** A straight edge with enough corners on it for the light. */
  const split = (a: [number, number], b: [number, number], n: number): [number, number][] => Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  const deep = 0.055;
  /** How wide the hole in the wood is, from its middle. */
  const bay = 0.066;
  /** The cushions end where the hole begins, or their corners would hang in the air. */
  const cut = (line: [number, number][]): [number, number][] => line.flatMap((a, i) => {
    const b = line[(i + 1) % line.length]!;
    const hole = POCKETS.find(({ at }) => Math.hypot(a[0] - at[0], a[1] - at[1]) < bay || Math.hypot(b[0] - at[0], b[1] - at[1]) < bay);
    if (!hole) return [a];
    const [far, near] = [a, b].map((p) => Math.hypot(p[0] - hole.at[0], p[1] - hole.at[1]) >= bay) as [boolean, boolean];
    if (far === near) return far ? [a] : [];
    // Half of what is left, again and again, until it is as close as anybody can see.
    let [out, into] = far ? [a, b] : [b, a];
    for (let k = 0; k < 20; k++) {
      const mid: [number, number] = [(out[0] + into[0]) / 2, (out[1] + into[1]) / 2];
      if (Math.hypot(mid[0] - hole.at[0], mid[1] - hole.at[1]) < bay) into = mid;
      else out = mid;
    }
    return far ? [a, out] : [out];
  });
  for (const sy of [-1, 1])
    for (const sx of [-1, 1]) {
      const [a, b] = [[SIDE, W] as [number, number], [L - CORNER, W] as [number, number]];
      const [c, d] = [jaw(b, 38, deep, 'up'), jaw(a, 104, deep, 'up')];
      const line = [...split(a, b, 9), ...split(b, c, 1), ...split(c, d, 9), ...split(d, a, 1)].map(([p, q]): [number, number] => [p * sx, q * sy]);
      piece(hides(lying(cut(line), nose, 0.004), [at[0], bed + nose / 2, at[2]]), [at[0], bed + nose / 2, at[2]], { skin: CLOTH, along: 0 });
    }
  for (const sx of [-1, 1]) {
    const [a, b] = [[L, W - CORNER] as [number, number], [L, -W + CORNER] as [number, number]];
    const c = jaw(a, 52, deep, 'out');
    const line = [...split(b, a, 9), ...split(a, c, 1), ...split(c, [c[0], -c[1]], 9), ...split([c[0], -c[1]], b, 1)].map(([p, q]): [number, number] => [p * sx, q]);
    piece(hides(lying(cut(line), nose, 0.004), [at[0], bed + nose / 2, at[2]]), [at[0], bed + nose / 2, at[2]], { skin: CLOTH, along: 2 });
  }
  /**
   * The wood around it, in one ring: outside a rectangle with round corners, inside the back of the cushions, with a
   * bay around every pocket.
   */
  const [ol, ow] = [L + BANK, W + BANK];
  const outer: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], k) => Array.from({ length: 7 }, (_, i): [number, number] => {
    const a = (k + i / 6) * (Math.PI / 2);
    return [sx! * (ol - 0.09) + Math.cos(a) * 0.09, sy! * (ow - 0.09) + Math.sin(a) * 0.09];
  }));
  const [il, iw] = [L + deep - 0.003, W + deep - 0.003];
  /** The way around the inside, and at every pocket around that instead. It begins in the middle of a short side, where there is none. */
  const inner: [number, number][] = [];
  const around: [number, number][] = [[-il, 0], [-il, -iw], [il, -iw], [il, iw], [-il, iw], [-il, 0]];
  /** The pocket it is at, and the angles where it meets it first and last, from the way that leads off the table. */
  let now: { hole: (typeof POCKETS)[number]; mid: number; from: number; to: number } | null = null;
  const past = () => {
    if (!now) return;
    const { hole: { at: [hx, hy] }, mid, from, to } = now;
    for (let i = 0; i <= 18; i++) {
      const a = mid + from + ((to - from) * i) / 18;
      inner.push([hx + Math.cos(a) * bay, hy + Math.sin(a) * bay]);
    }
    now = null;
  };
  for (let k = 0; k < 5; k++) {
    const [a, b] = [around[k]!, around[k + 1]!];
    const steps = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.004);
    for (let i = 0; i < steps; i++) {
      const p: [number, number] = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps];
      const hole = POCKETS.find(({ at: [hx, hy] }) => Math.hypot(p[0] - hx, p[1] - hy) < bay);
      if (hole) {
        const [hx, hy] = hole.at;
        const mid = Math.abs(hx) > 0.1 ? Math.atan2(Math.sign(hy), Math.sign(hx)) : Math.atan2(Math.sign(hy), 0);
        const off = Math.atan2(p[1] - hy, p[0] - hx) - mid;
        const turn = Math.atan2(Math.sin(off), Math.cos(off));
        now ??= { hole, mid, from: turn, to: turn };
        now.to = turn;
        continue;
      }
      past();
      if (i % 36 === 0) inner.push(p);
    }
  }
  const outline = new THREE.Shape(outer.map(([p, q]) => new THREE.Vector2(p, q)));
  outline.holes.push(new THREE.Path(inner.map(([p, q]) => new THREE.Vector2(p, q))));
  const high = 0.046;
  piece(hides(new THREE.ExtrudeGeometry(outline, { depth: high + 0.024, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 2 }).rotateX(-Math.PI / 2), [at[0], bed - 0.03, at[2]]), [at[0], bed - 0.03, at[2]], { skin: PANEL, along: 0 });
  for (const { at: [hx, hy] } of POCKETS) {
    // Nothing to see in there, apart from the leather around it.
    // It is a little narrower than the hole, so that nobody sees the wood behind it.
    piece(inward(new THREE.CylinderGeometry(bay - 0.002, bay - 0.005, 0.1, 40, 2, true)), [at[0] + hx, bed - 0.012, at[2] - hy], { skin: BLACK });
    piece(new THREE.CircleGeometry(0.0655, 40).rotateX(-Math.PI / 2), [at[0] + hx, bed + 0.0008, at[2] - hy], { skin: BLACK });
    const mid = Math.abs(hx) > 0.1 ? Math.atan2(Math.sign(hy), Math.sign(hx)) : Math.atan2(Math.sign(hy), 0);
    const reach = Math.abs(hx) > 0.1 ? 1.95 : 1.35;
    piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => {
      const a = mid + ((i - 6) / 6) * reach;
      return new THREE.Vector3(Math.cos(a) * (bay - 0.002), 0, -Math.sin(a) * (bay - 0.002));
    })), 22, 0.0065, 7), [at[0] + hx, bed + high - 0.004, at[2] - hy], { skin: OXBLOOD });
  }
  // Small pieces of ivory, to aim by.
  const sight = (dx: number, dy: number) => piece(new THREE.CylinderGeometry(0.0062, 0.0062, 0.002, 12), [at[0] + dx, bed + high + 0.0005, at[2] - dy], { skin: IVORY });
  for (const s of [-1, 1]) {
    for (const k of [1, 2, 3]) for (const e of [-1, 1]) sight(e * (k * L) / 4, s * (W + 0.112));
    for (const k of [-1, 0, 1]) sight(s * (L + 0.112), (k * W) / 2);
  }
  // What carries all of it.
  const skirt = (more: number, low: number, up: number, skin: Skin) => {
    const [l, w] = [ol - more, ow - more];
    box([x - l, low, z - w], [x + l, up, z + w], { sides: 'xXyzZ', fine: 6, skin });
  };
  skirt(0.035, bed - 0.21, bed - 0.03, WOOD);
  skirt(0.02, bed - 0.225, bed - 0.2, DARK);
  skirt(0.022, bed - 0.05, bed - 0.03, DARK);
  for (const s of [-1, 1]) {
    for (const e of [-1, 0, 1]) box([x + e * 0.78 - 0.33, bed - 0.18, z + s * (ow - 0.035)], [x + e * 0.78 + 0.33, bed - 0.07, z + s * (ow - 0.026)], { sides: s > 0 ? 'xXyYZ' : 'xXyYz', fine: 7, skin: PANEL });
    box([x + s * (ol - 0.035), bed - 0.18, z - 0.5], [x + s * (ol - 0.026), bed - 0.07, z + 0.5], { sides: s > 0 ? 'XyYzZ' : 'xyYzZ', fine: 7, skin: PANEL });
  }
  const leg = () => turned([[0.05, 0], [0.066, 0.012], [0.07, 0.035], [0.055, 0.06], [0.05, 0.075], [0.074, 0.12], [0.09, 0.19], [0.084, 0.27], [0.06, 0.345], [0.052, 0.38], [0.07, 0.4], [0.074, 0.42], [0.06, 0.44], [0.062, 0.455]], 22);
  for (const dx of [-1, 0, 1]) for (const dz of [-1, 1]) {
    const [lx, lz] = [x + dx * (ol - 0.17), z + dz * (ow - 0.16)];
    piece(leg(), [lx, 0, lz], { skin: WOOD });
    box([lx - 0.075, 0.45, lz - 0.075], [lx + 0.075, bed - 0.2, lz + 0.075], { sides: 'xXyzZ', fine: 8, skin: WOOD, along: 1 });
  }
}
/** The lamp above it. It goes up when somebody plays, so it is not part of the plan, but its light is. */
export const LAMP = { y: 1.74, apart: 0.74, r: 0.2 } as const;

/** Persian, more or less. */
export const RUG = { x: X, z: -16.6, wide: 4.5, deep: 2.95 } as const;
box([RUG.x - RUG.wide / 2, 0, RUG.z - RUG.deep / 2], [RUG.x + RUG.wide / 2, 0.012, RUG.z + RUG.deep / 2], { sides: 'xXYzZ', fine: 9, skin: OXBLOOD, tag: 'rug' });

/* A table for chess ---------------------------------------------------------------------------- */

/** The middle of the board, and how wide one of its squares is. */
export const CHESS = { x: X - 2.86, z: -18.02, top: 0.74, square: 0.054, wide: 0.86, deep: 0.62 } as const;
/** The two kinds of wood on the board. */
export const [LIGHT, SHADE]: [Skin, Skin] = [{ colour: '#c9a26a', grain: 'straight', depth: 0.4, gloss: 0.44 }, { colour: '#5a3322', grain: 'straight', depth: 0.45, gloss: 0.44 }];
{
  const { x, z, top: high, square: q, wide, deep } = CHESS;
  box([x - wide / 2, high - 0.032, z - deep / 2], [x + wide / 2, high - 0.002, z + deep / 2], { sides: ALL, fine: 18, skin: PANEL });
  box([x - wide / 2 + 0.03, high - 0.06, z - deep / 2 + 0.03], [x + wide / 2 - 0.03, high - 0.032, z + deep / 2 - 0.03], { sides: 'xXyzZ', fine: 7, skin: DARK });
  box([x - 4 * q - 0.024, high - 0.002, z - 4 * q - 0.024], [x + 4 * q + 0.024, high - 0.0012, z + 4 * q + 0.024], { sides: 'Y', fine: 22, skin: DARK, along: 0 });
  box([x - 4 * q - 0.0045, high - 0.0012, z - 4 * q - 0.0045], [x + 4 * q + 0.0045, high - 0.0006, z + 4 * q + 0.0045], { sides: 'Y', fine: 22, skin: LIGHT, along: 0 });
  for (let i = 0; i < 64; i++) {
    const [cx, cz] = [(i % 8) - 4, Math.floor(i / 8) - 4];
    // The corner on the right of whoever plays is a light one.
    box([x + cx * q, high - 0.0006, z + cz * q], [x + (cx + 1) * q, high, z + (cz + 1) * q], { sides: 'Y', fine: 40, skin: (i + Math.floor(i / 8)) % 2 ? SHADE : LIGHT, along: i % 3 ? 2 : 0, tag: 'square' });
  }
  piece(turned([[0.03, 0.12], [0.055, 0.14], [0.075, 0.2], [0.05, 0.27], [0.032, 0.32], [0.028, 0.44], [0.04, 0.5], [0.034, 0.54], [0.06, 0.6], [0.075, 0.66], [0.075, high - 0.06]], 24), [x, 0, z], { skin: WOOD });
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2);
    piece(bent([[Math.cos(a) * 0.03, 0.2, Math.sin(a) * 0.03], [Math.cos(a) * 0.14, 0.17, Math.sin(a) * 0.14], [Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24], [Math.cos(a) * 0.31, 0.026, Math.sin(a) * 0.31]], 0.02, 14, 9), [x, 0, z], { skin: WOOD });
    piece(ball(0.027, 12, 9), [x + Math.cos(a) * 0.315, 0.027, z + Math.sin(a) * 0.315], { skin: 'brass' });
  }
}
armchair(plan, { x: CHESS.x - 0.06, z: CHESS.z - 0.92, turn: 0.08 }, OXBLOOD);

/** A lamp to read by, next to that chair. */
export const FLOOR_LAMP = { x: CHESS.x - 0.95, z: CHESS.z - 1.0, y: 1.56 } as const;
{
  const { x, z, y } = FLOOR_LAMP;
  piece(stepped([[0.14, 0], [0.145, 0.012], [0.135, 0.026], [0.07, 0.036], [0.03, 0.05], [0.015, 0.08], [0.0115, 0.12], [0.0105, 0.7], [0.02, 0.715], [0.02, 0.735], [0.0105, 0.75], [0.0095, y + 0.06]], 26), [x, 0, z], { skin: 'brass' });
  piece(ball(0.016, 12, 9), [x, y + 0.215, z], { skin: 'brass' });
  piece(rod([0, y + 0.05, 0], [0, y + 0.21, 0], 0.004, 6), [x, 0, z], { skin: 'brass' });
}

/* A table for cards ------------------------------------------------------------------------------ */

export const CARDS = { x: X + 2.62, z: -17.36, top: 0.74, wide: 0.98, deep: 0.84 } as const;
{
  const { x, z, top: high, wide, deep } = CARDS;
  const [w, d] = [wide / 2, deep / 2];
  box([x - w + 0.05, high - 0.02, z - d + 0.05], [x + w - 0.05, high, z + d - 0.05], { sides: 'Y', fine: 24, skin: CLOTH, tag: 'baize' });
  const line = (skin: Skin, more: number, thick: number, up: number, low: number, fine: number) => {
    for (const s of [-1, 1]) {
      box([x - w + more, low, z + s * (d - more)], [x + w - more, up, z + s * (d - more - thick)], { sides: ALL, fine, skin });
      box([x + s * (w - more), low, z - d + more + thick], [x + s * (w - more - thick), up, z + d - more - thick], { sides: 'xXyY', fine, skin });
    }
  };
  line(PANEL, 0, 0.05, high + 0.007, high - 0.03, 18);
  line(GILT, 0.05, 0.004, high + 0.0012, high - 0.01, 18);
  line(WOOD, 0.03, 0.02, high - 0.03, high - 0.12, 8);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    piece(turned([[0.012, 0], [0.018, 0.01], [0.014, 0.04], [0.024, 0.4], [0.028, 0.5], [0.02, 0.52], [0.03, 0.54], [0.03, 0.56]], 14), [x + a * (w - 0.055), 0, z + b * (d - 0.055)], { skin: WOOD });
    box([x + a * (w - 0.055) - 0.029, 0.56, z + b * (d - 0.055) - 0.029], [x + a * (w - 0.055) + 0.029, high - 0.03, z + b * (d - 0.055) + 0.029], { sides: 'xXyzZ', fine: 8, skin: WOOD, along: 1 });
  }
}
/** A chair with a round back, pushed away from the table. */
{
  const where = { x: CARDS.x + 0.12, z: CARDS.z - 0.82, turn: -0.12 };
  const at = from(where);
  const put = (shape: THREE.BufferGeometry, dx: number, y: number, dz: number, skin: Skin = WOOD) => piece(shape, at(dx, y, dz), { skin, turn: where.turn });
  put(cushion(0.44, 0.06, 0.42, 0.028, 4), 0, 0.47, 0, OXBLOOD);
  put(cushion(0.46, 0.045, 0.44, 0.012, 2), 0, 0.42, 0);
  for (const s of [-1, 1]) {
    put(turned([[0.012, 0], [0.018, 0.02], [0.02, 0.2], [0.016, 0.26], [0.022, 0.3], [0.022, 0.41]], 10), s * 0.19, 0, 0.18);
    put(rod([0, 0, -0.05], [0, 0.42, 0], 0.014, 8, 0.02, 2), s * 0.18, 0, -0.18);
  }
  put(bent([[-0.2, 0.42, -0.19], [-0.215, 0.7, -0.23], [-0.13, 0.93, -0.27], [0, 0.98, -0.285], [0.13, 0.93, -0.27], [0.215, 0.7, -0.23], [0.2, 0.42, -0.19]], 0.016, 30, 8), 0, 0, 0);
  for (const dx of [-0.1, -0.05, 0, 0.05, 0.1]) put(rod([dx, 0.43, -0.195], [dx * 1.1, 0.96 - dx * dx * 2, -0.28], 0.006, 6, 0.006, 3), 0, 0, 0);
  part(where.x, where.z, where.turn, [0, 0.45, 0], [0.42, 0.06, 0.4], { sides: '', ghost: true });
}

/* The pinball machine ---------------------------------------------------------------------------- */

/**
 * It has rails of wood, as they all did before there was steel to spare. `z` is where the board begins, on the side of
 * whoever plays, and `low` how high it is there. From there it goes up by `slope`, in radians.
 */
export const MACHINE = { x: X + 4.0, z: -19.3, low: 0.84, slope: 0.1, wall: 0.03, glass: 0.075 } as const;
/** Where something on the board is in the room: across, up the board, and so high above it. */
export function onBoard(x: number, y: number, high = 0): Vec {
  const [c, s] = [Math.cos(MACHINE.slope), Math.sin(MACHINE.slope)];
  return [MACHINE.x + x - SIZE.wide / 2, MACHINE.low + y * s + high * c, MACHINE.z - y * c + high * s];
}
/** The picture that lights up behind the board: its middle, and how large it is. */
export const BACKGLASS = { x: MACHINE.x, y: 1.41, z: MACHINE.z - 1.075, wide: 0.54, high: 0.62 } as const;
/** What somebody pulls to play a ball. */
export const PLUNGER: Vec = [MACHINE.x + 0.233, MACHINE.low + 0.006, MACHINE.z + 0.06];
{
  const { x, z, low, slope, wall, glass } = MACHINE;
  const half = SIZE.wide / 2;
  const back = 1.31;
  const up = (d: number, more: number) => low + d * Math.tan(slope) + more;
  // Its two long sides, seen from the side: out from the wall is to the left.
  const flat = (points: [number, number][], thick: number) => sawn(points, thick, 0.003).rotateY(Math.PI / 2);
  const steps = [0, 0.25, 0.5, 0.75, 1];
  const side = (from2: number, to: number, a: (d: number) => number, b: (d: number) => number): [number, number][] => [...steps.map((t): [number, number] => [from2 + (to - from2) * t, a(from2 + (to - from2) * t)]), ...[...steps].reverse().map((t): [number, number] => [from2 + (to - from2) * t, b(from2 + (to - from2) * t)])];
  for (const s of [-1, 1]) {
    piece(flat(side(-0.04, back, () => 0.5, (d) => up(d, glass - 0.02)), wall), [x + s * (half + wall / 2), 0, z], { skin: LACQUER, along: 2 });
    piece(flat(side(-0.05, 1.06, (d) => up(d, glass - 0.02), (d) => up(d, glass + 0.006)), wall + 0.012), [x + s * (half + wall / 2 + 0.002), 0, z], { skin: PANEL, along: 2 });
    // Two stripes, and a star that the wind has blown into a comet.
    for (const [a, h] of [[0.6, 0.02], [0.64, 0.01]] as const) piece(flat(side(0.02, back - 0.04, () => a, () => a + h), 0.002), [x + s * (half + wall + 0.0005), 0, z], { skin: CREAM, along: 2 });
    const star = Array.from({ length: 10 }, (_, i): [number, number] => {
      const [a, r] = [(i / 10) * Math.PI * 2 + 0.3, i % 2 ? 0.03 : 0.075];
      return [0.32 + Math.cos(a) * r, 0.775 + Math.sin(a) * r];
    });
    piece(flat(star, 0.002), [x + s * (half + wall + 0.0005), 0, z], { skin: CREAM, along: 2 });
  }
  box([x - half - wall, 0.5, z + 0.012], [x + half + wall, up(0, glass - 0.02), z + 0.042], { sides: 'xXyYZ', fine: 9, skin: LACQUER });
  box([x - half - wall - 0.012, up(0, glass - 0.024), z + 0.004], [x + half + wall + 0.012, up(0, glass + 0.006), z + 0.054], { sides: ALL, fine: 14, skin: PANEL });
  box([x - half - wall, 0.5, z - back], [x + half + wall, 0.52, z + 0.04], { sides: 'y', fine: 5, skin: DARK });
  // Where the money goes in, and what the visitor holds on to.
  box([x - 0.1, 0.56, z + 0.042], [x + 0.1, 0.78, z + 0.05], { sides: 'xXyYZ', fine: 14, skin: 'steel' });
  box([x - 0.045, 0.7, z + 0.05], [x + 0.045, 0.75, z + 0.054], { sides: 'xXyYZ', fine: 20, skin: 'brass' });
  box([x - 0.012, 0.718, z + 0.054], [x + 0.012, 0.722, z + 0.0545], { sides: 'Z', fine: 20, skin: BLACK });
  piece(turned([[0.018, 0], [0.02, 0.004], [0.016, 0.008], [0.009, 0.01], [0.009, 0.02]], 18).rotateX(Math.PI / 2), [PLUNGER[0], PLUNGER[1], z + 0.05], { skin: 'steel' });
  // A button on each side, for the flippers.
  for (const s of [-1, 1]) piece(turned([[0.016, 0], [0.016, 0.004], [0.011, 0.005], [0.0105, 0.012], [0, 0.0135]], 18).rotateZ((-s * Math.PI) / 2), [x + s * (half + wall + 0.001), 0.83, z - 0.08], { skin: 'steel' });
  // Behind the board stands the box with the picture and the numbers.
  const { y, wide, high, z: face } = BACKGLASS;
  const [w, h] = [wide / 2, high / 2];
  box([x - w - 0.045, y - h - 0.22, z - back], [x + w + 0.045, y + h + 0.05, face - 0.02], { sides: 'xXYZ', fine: 7, skin: LACQUER });
  for (const s of [-1, 1]) box([x + s * w, y - h - 0.03, face - 0.02], [x + s * (w + 0.05), y + h + 0.03, face + 0.018], { sides: 'xXyYZ', fine: 9, skin: PANEL, along: 1 });
  box([x - w - 0.05, y + h, face - 0.02], [x + w + 0.05, y + h + 0.055, face + 0.024], { sides: 'xXyYZ', fine: 9, skin: PANEL });
  box([x - w - 0.05, y - h - 0.16, face - 0.02], [x + w + 0.05, y - h, face + 0.018], { sides: 'xXyYZ', fine: 9, skin: PANEL });
  // Legs that stand a little apart.
  for (const s of [-1, 1]) {
    piece(rod([0, 0, 0], [-s * 0.012, 0.56, -0.02], 0.013, 10, 0.02, 3), [x + s * (half + wall + 0.012), 0.02, z + 0.05], { skin: 'steel' });
    piece(rod([0, 0, 0], [-s * 0.012, 0.56, 0], 0.013, 10, 0.02, 3), [x + s * (half + wall + 0.012), 0.02, z - back + 0.06], { skin: 'steel' });
    for (const dz of [0.05, -back + 0.06]) piece(stepped([[0.022, 0], [0.022, 0.012], [0.008, 0.02], [0.008, 0.03]], 16), [x + s * (half + wall + 0.012), 0, z + dz], { skin: 'steel' });
  }
  // As far as the light is concerned, there is a board in there.
  box([x - half, low - 0.05, z - 1.06], [x + half, low, z], { sides: '', ghost: true, skin: CREAM, white: 0.4 });
}

/* Whatever else is around ------------------------------------------------------------------------- */

palm(plan, [east - 0.5, 0, -17.6], 2.1, 12, 'brass', LEAF);
palm(plan, [west + 0.55, 0, -15.6], 2.0, 5, 'brass', LEAF);
/** Two stools with a leather seat, for whoever waits for their turn. */
for (const [x, z] of [[X - 1.95, north + 0.75], [X + 1.75, north + 0.7]] as const) {
  piece(cushion(0.36, 0.09, 0.36, 0.04, 4), [x, 0.7, z], { skin: OXBLOOD });
  piece(stepped([[0.17, 0.63], [0.175, 0.64], [0.175, 0.66], [0.16, 0.668]], 24), [x, 0, z], { skin: DARK });
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (Math.PI / 2);
    piece(rod([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], [Math.cos(a) * 0.13, 0.64, Math.sin(a) * 0.13], 0.013, 8, 0.017, 3), [x, 0, z], { skin: WOOD });
  }
  piece(new THREE.TorusGeometry(0.172, 0.008, 6, 30).rotateX(Math.PI / 2), [x, 0.24, z], { skin: 'brass' });
}

/* Lamps ---------------------------------------------------------------------------------------------- */

/** Globes of white glass on the walls, in pairs, and four more under the ceiling where nobody looks at a table through them. */
export const GLOBES: { at: Vec; r: number; power: number }[] = [];
for (const [x, y, z, side] of [[X - 1.52, 2.2, north, 0], [X + 1.52, 2.2, north, 0], [east, 2.2, -19.0, -1], [east, 2.2, -15.4, -1], [east, 2.2, -12.0, -1], [west, 2.2, -19.55, 1], [west, 2.2, -15.7, 1], [west, 2.2, -11.5, 1]] as const) {
  const out = 0.2;
  const at = (u: number, v: number): Vec => (side ? [side * u, v, 0] : [0, v, u]);
  const turn = side ? (side * Math.PI) / 2 : 0;
  piece(turned([[0.05, 0], [0.053, 0.008], [0.036, 0.016], [0.013, 0.024]], 18).rotateX(Math.PI / 2).rotateY(turn), [x, y - 0.12, z], { skin: 'brass' });
  piece(bent([at(0, -0.12), at(0.07, -0.19), at(0.16, -0.19), at(out, -0.1)], 0.008, 16, 8), [x, y, z], { skin: 'brass' });
  piece(turned([[0.004, -0.115], [0.026, -0.105], [0.042, -0.088], [0.046, -0.07], [0.041, -0.068]], 16), [x + at(out, 0)[0], y, z + at(out, 0)[2]], { skin: 'brass' });
  const [dx, , dz] = at(out, 0);
  GLOBES.push({ at: [x + dx, y, z + dz], r: 0.082, power: 0.3 });
}
for (const dx of [-3.45, 3.45])
  for (const z of [-14.95, -12.65]) {
    const [y, r] = [3.05, 0.15];
    piece(rod([0, r + 0.05, 0], [0, top - y, 0], 0.009, 8, 0.009, 4), [X + dx, y, z], { skin: 'brass' });
    piece(turned([[0.066, r - 0.018], [0.07, r - 0.008], [0.06, r + 0.02], [0.026, r + 0.04], [0.02, r + 0.075], [0.009, r + 0.085]], 20), [X + dx, y, z], { skin: 'brass' });
    piece(turned([[0.02, -0.04], [0.075, -0.025], [0.08, 0]], 18), [X + dx, top, z], { skin: 'brass' });
    GLOBES.push({ at: [X + dx, y, z], r, power: 1 });
  }

/* Books on how to play ------------------------------------------------------------------------------- */

/** One for each game, in the compartment that nobody had put anything into. What is on their backs is up to `patterns.ts`. */
export const BOOKS = { x: SHELF.west + ((SHELF.east - SHELF.west) / 3) * 2.5, y: SHELF.low, z: north + 0.29, thick: 0.084, high: 0.37, colours: { chess: '#5b2d1c', pool: '#1f4a36', patience: '#6d2420', pinball: '#234059' } } as const;
{
  const { x, y, z, thick, high, colours } = BOOKS;
  Object.entries(colours).forEach(([id, colour], i) => {
    const left = x + (i - 2) * (thick + 0.002);
    box([left, y, north + 0.05], [left + thick, y + high, z], { sides: 'xXYZ', fine: 9, skin: { colour, grain: 'leather', depth: 0.3, gloss: 0.35 }, along: 1, tag: `book ${id}` });
  });
  // Two blocks of wood, so that they stay up.
  for (const s of [-1, 1]) box([x + s * (thick * 2 + 0.036) - 0.03, y, north + 0.08], [x + s * (thick * 2 + 0.036) + 0.03, y + 0.15, z - 0.03], { sides: 'xXYZ', fine: 9, skin: PANEL, along: 1 });
}

/* What the loose book stands next to ------------------------------------------------------------------ */

onDoor(() => {
  const { x, y, z, wide } = LOOSE;
  for (const [left, thick, high, colour] of [[-wide / 2 - 0.104, 0.052, 0.27, '#2c3a2a'], [-wide / 2 - 0.05, 0.048, 0.3, '#4a2f1c'], [wide / 2 + 0.002, 0.044, 0.262, '#2a3346']] as const) {
    const skin: Skin = { colour, grain: 'leather', depth: 0.3, gloss: 0.35 };
    box([x + left, y, z - 0.2], [x + left + thick, y + high, z - 0.008], { sides: 'xXYZ', fine: 9, skin, along: 1 });
    for (const up of [0.16, 0.8]) box([x + left, y + high * up, z - 0.008], [x + left + thick, y + high * up + 0.006, z - 0.0072], { sides: 'Z', fine: 9, skin: GILT, along: 0 });
  }
});

/* Light ---------------------------------------------------------------------------------------------- */

const evening = WINDOWS.map((z): Source => ({ kind: 'pane', points: [5, 6], at: [west - WINDOW.deep + 0.02, MIDDLE, z], across: [0, 0, -WINDOW.half * 2], up: [0, WINDOW.top - WINDOW.sill, 0] }));
/** What each game knows about the light around it. */
const over = ({ x, z, top: y }: { x: number; z: number; top: number }, up = 0.12): Vec => [x, y + up, z];
plan.finish({
  walls: ROOM,
  holes: { west: ([, y, z]) => inWindow(z, y) },
  lights: [
    evening,
    GLOBES.map(({ at, power }): Source => ({ kind: 'globe', at, power })),
    // These are always on: over the table, and next to the chair.
    [...[-1, 0, 1].map((k): Source => ({ kind: 'shade', at: [TABLE.x + k * LAMP.apart, LAMP.y - 0.02, TABLE.z], power: 1 })), { kind: 'shade', at: [FLOOR_LAMP.x, FLOOR_LAMP.y, FLOOR_LAMP.z], power: 0.9 }],
  ],
  channels: [[0, 'direct'], [0, 'bounced'], [1, 'direct'], [1, 'bounced'], [2, 'direct'], [2, 'bounced']],
  probes: () => ({
    chess: over(CHESS), cards: over(CARDS, 0.06), pool: [TABLE.x, TABLE.bed + BALL * 3, TABLE.z], pinball: onBoard(0.25, 0.5, 0.1),
    backglass: [BACKGLASS.x, BACKGLASS.y, BACKGLASS.z + 0.12], plunger: [PLUNGER[0], PLUNGER[1], PLUNGER[2] + 0.08],
    lamp: [TABLE.x, LAMP.y + 0.16, TABLE.z + 0.4], shade: [FLOOR_LAMP.x, FLOOR_LAMP.y + 0.1, FLOOR_LAMP.z + 0.32],
    clock: [CLOCK.x, CLOCK.y, north + 0.32], globe: [X, 2.8, -14.4], loose: [LOOSE.x, LOOSE.y + 0.2, LOOSE.z + 0.07], case: [FURTHER.backroom.x, 1.5, FURTHER.backroom.front + 0.35],
  }),
});
