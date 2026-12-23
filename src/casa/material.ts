import * as THREE from 'three';
import { type Also, HOLES, type Kind, LIT, PATTERNS, RODS, textOf } from './lit';
import { CHANNELS, type Opening, type Plan } from './plan';
import { Probe, type Around } from './probe';
import { exposed, MIRROR } from './screen';
import { caught } from './shadow';
import { Shared } from './shared';
import { GRAINS, skinOf, type Skin, type SkinName } from './skins';

/**
 * Everything in a room is lit the same way: by the light measured beforehand (`scripts/bake.ts`),
 * plus the sun, which moves and so has to be worked out as it goes. What is polished also mirrors
 * the room, from a small picture of it that is taken again whenever the light changes.
 * `lit.ts` is how that is done, and here are the numbers for it.
 */

const areaOf = (o: Opening) => (o.kind === 'round' ? Math.PI * o.r ** 2 : o.wide * (o.kind === 'flat' ? o.deep : o.high * (o.many ?? 1)));
/** How much of them the sun can come through at the same time. It is never in the west and in the east at once. */
const sunny = (openings: Opening[], walls: Plan['walls']): number => {
  const all = (some: (o: Opening) => boolean) => openings.filter(some).reduce((sum, o) => sum + areaOf(o), 0);
  const west = (o: Opening) => o.at[0] < (walls.west + walls.east) / 2;
  return all((o) => o.kind !== 'window') + Math.max(all((o) => o.kind === 'window' && west(o)), all((o) => o.kind === 'window' && !west(o)));
};
const sizeOf = (o?: Opening): THREE.Vector4 =>
  !o ? new THREE.Vector4()
  : o.kind === 'round' ? new THREE.Vector4(o.r, -1, 0, 0)
  : o.kind === 'flat' ? new THREE.Vector4(o.wide / 2, o.deep / 2, 0, 0)
  : new THREE.Vector4(o.wide / 2, o.high / 2, o.many ? o.apart! : 0, ((o.many ?? 1) - 1) / 2);

/** One set of numbers for every material in a room, so the time of day changes in one place. */
function airOf(even: readonly number[], plan: Plan, openings: Opening[]) {
  if (openings.length > HOLES) throw new Error(`The sun can only come in through ${HOLES} kinds of openings.`);
  return {
    uSheet: { value: null as THREE.Texture | null },
    uRow: { value: new THREE.Vector2(plan.row, plan.high) },
    uGrain: { value: null as THREE.Texture | null },
    /** What a mirror in the middle of the room would see. */
    uRoom: { value: null as THREE.CubeTexture | THREE.Texture | null },
    uEye: { value: new THREE.Vector3() },
    uLow: { value: new THREE.Vector3(plan.walls.west, 0, plan.walls.north) },
    uHigh: { value: new THREE.Vector3(plan.walls.east, plan.walls.top, plan.walls.south) },
    /** The colour of each of the six kinds of light the sheet knows. */
    uLight: { value: Array.from({ length: CHANNELS }, () => new THREE.Color(0, 0, 0)) },
    /**
     * For each of them: below 1 brings dark corners up, the way eyes do once they are used to a room.
     * Above 1 does the opposite, which makes the night. What is lit glows, and the rest stays dark.
     */
    uEven: { value: even.map((e) => e * 2) },
    /** Towards the sun, and the colour it has. */
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSunlight: { value: new THREE.Color(0, 0, 0) },
    ...caught(),
    /**
     * What the sun comes in through. `uHole` turns a place in the room into where its light went through the plane that
     * the opening is in, from the middle of it, and how far away that is. Then half its size, which is -1 the other way
     * for something round, and for a row of them how far apart they are, and how many there are to each side.
     */
    uHoles: { value: 0 },
    uHole: { value: Array.from({ length: HOLES }, () => new THREE.Matrix4()) },
    // The shader expects all of them, no matter how many there are.
    uSize: { value: Array.from({ length: HOLES }, (_, i) => sizeOf(openings[i])) },
    uArea: { value: sunny(openings, plan.walls) },
    /** The patch of sun, which lights the room around it. */
    uPatch: { value: new THREE.Vector3() },
    uPatchFace: { value: new THREE.Vector3(0, 1, 0) },
    uPatchGlow: { value: new THREE.Color(0, 0, 0) },
  };
}
export type Air = ReturnType<typeof airOf>;

/** Tells the light in a room where the sun is now. If it is not `up`, nobody has to look for it. */
export function aim({ uHoles, uHole, uSun }: Air, openings: Opening[], up: boolean): void {
  const { x, y, z } = uSun.value;
  uHoles.value = up ? openings.length : 0;
  if (!up) return;
  const side = Math.abs(x) < 1e-4 ? 1e-4 : x;
  openings.forEach(({ at: [a, b, c], kind }, i) => {
    if (kind === 'window') uHole.value[i]!.set(-z / side, 0, 1, (z / side) * a - c, -y / side, 1, 0, (y / side) * a - b, -1 / side, 0, 0, a / side, 0, 0, 0, 1);
    else uHole.value[i]!.set(1, -x / y, 0, (x / y) * b - a, 0, -z / y, 1, (z / y) * b - c, 0, -1 / y, 0, b / y, 0, 0, 0, 1);
  });
}

export interface Made {
  /** One skin for all of it. Without it, every corner has brought its own. */
  skin?: Skin | SkinName;
  /** A colour on top of that, or instead of it. */
  colour?: THREE.ColorRepresentation;
  map?: THREE.Texture;
  /** What the picture is for: how something looks, how it glows once it is `emissive`, or both. */
  mapped?: 'look' | 'glow' | 'both';
  /** Every corner has a colour of its own, in `tint`, and that is all it has. */
  tinted?: boolean;
  /**
   * Where it gets its light from. The sides of boxes read the sheet, `corners` have a point of their
   * own each, and of many small things each `copy` has one. Things that move know the light where they are.
   */
  lit?: 'sheet' | 'corners' | 'copy' | 'books' | Around | Probe;
  /** A floor of short boards laid herringbone, of long ones, or of narrow strips. */
  parquet?: 'herringbone' | 'planks' | 'strips';
  /** Boards side by side, this wide in metres. They run along the grain. Only for what brings its own skins. */
  boards?: number;
  /** Somebody who moves around in front of it: two ends of a rod each time, with how thick and how long it is, and at last the middle and the size of all of it. */
  shade?: { value: THREE.Vector4[] };
  /** A wall of bricks. */
  bricks?: boolean;
  /** A shelf full of records, along x. Whatever faces another way is the front of the first one. */
  spines?: boolean;
  /** Books nobody has written yet: every copy has a `book`, see `BOUND` in `lit.ts`. They are always `lit` like books. */
  bound?: boolean;
  /** Books with a colour of their own. Each copy has an `ink`: how strong that is, from old paper, 0, to 1. */
  ink?: boolean;
  /** Each copy has a `tile`, its own part of the picture. */
  tiles?: boolean;
  /** Lit by itself, for lampshades and letters. */
  emissive?: THREE.ColorRepresentation;
  /** What nothing else does, and the numbers for it. It takes another shader, and somebody has to wait for that. */
  also?: Also;
  uniforms?: Record<string, THREE.IUniform>;
  more?: THREE.MaterialParameters;
}

/** How long a board is, counted in widths, and how wide in metres. */
const FLOORS = { herringbone: [6, 0.085], planks: [13, 0.19], strips: [21, 0.068] } as const;

/** Something in the light of a room. */
export class Stuff extends Shared {
  constructor(kind: Kind = 'plain', uniforms: Record<string, THREE.IUniform> = {}, more: THREE.MaterialParameters = {}, also?: Also) {
    const { defines, ...text } = textOf(kind, also);
    super(text, { uGlow: { value: new THREE.Color(0, 0, 0) }, uMapped: { value: 0 }, uBoth: { value: more.side === THREE.DoubleSide }, ...uniforms }, more);
    this.defines = defines;
  }

  /** The light it has by itself. */
  get emissive(): THREE.Color {
    return this.uniforms.uGlow!.value as THREE.Color;
  }
}

/** Makes a material out of whatever you like. */
export type Make = (options?: Made) => Stuff;

/** The material of one room: `air` is the light in it, and `made` makes things out of whatever you like. */
export function materials(plan: Plan, openings: Opening[], even: readonly number[]): { air: Air; made: Make } {
  const air = airOf(even, plan, openings);

  function made({ skin: whole, colour: c, map, mapped = 'look', tinted, lit = 'sheet', parquet, bricks, spines, boards, shade, bound, ink, tiles, emissive, also, uniforms, more }: Made = {}): Stuff {
    const one = whole ? skinOf(whole) : null;
    const probe = Array.isArray(lit) ? new Probe(lit) : lit instanceof Probe ? lit : null;
    // Things in more than one skin carry it in their corners.
    const own = !one && !map && c === undefined && !bound && !parquet && !tinted;
    const kind = one ?? { grain: 'leather', depth: map || c !== undefined || tinted ? 0.06 : 0.3, gloss: 0.06, metal: false };
    const pattern = parquet ? (parquet === 'herringbone' ? 'herringbone' : 'planks') : bricks ? 'bricks' : spines ? 'spines' : boards ? 'boards' : null;
    const rods = shade ? (shade.value.length - 1) / 2 : 0;
    if (rods > RODS) throw new Error(`Nobody can have more than ${RODS} arms and legs.`);

    if ((pattern || bound) && (map || ink || probe || more)) throw new Error('Whatever is drawn board by board has no picture on it, and it stays where it is.');

    const it = new Stuff(bound ? 'bound' : pattern ? 'pattern' : 'plain', {
      ...air,
      uLit: { value: probe ? LIT.probe : LIT[lit as keyof typeof LIT] },
      uOwn: { value: tinted ? 1 : own ? 2 : 0 },
      uSkin: { value: new THREE.Vector4(GRAINS.indexOf(kind.grain as 'leather'), kind.depth, kind.gloss, kind.metal ? 1 : 0) },
      uTiled: { value: !!tiles },
      uInked: { value: !!ink },
      uRods: { value: rods },
      ...(probe && { uProbe: probe }),
      // The shader wants all of them, no matter how many there are.
      ...(shade && { uShade: { value: Array.from({ length: RODS * 2 + 1 }, (_, i) => shade.value[i] ?? new THREE.Vector4()) } }),
      ...(pattern && { uPattern: { value: PATTERNS[pattern] }, uBoard: { value: new THREE.Vector2(...(parquet ? FLOORS[parquet] : [0, boards ?? 1])) } }),
      ...uniforms,
    }, more, also);
    it.color.set(c ?? one?.colour ?? '#ffffff');
    if (emissive !== undefined) it.emissive.set(emissive);
    if (map) {
      it.map = map;
      it.uniforms.uMapped!.value = { look: 1, glow: 2, both: 3 }[mapped];
    }
    return it;
  }

  return { air, made };
}

/** The layer of what the mirror sees. In there, anything small would only be a few spots. */
export const LARGE = 1;

/** A small mirror ball in the middle of the room. */
export class Mirror {
  private target = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private camera = new THREE.CubeCamera(0.1, 60, this.target);

  constructor(private air: Air, x: number, y: number, z: number) {
    this.camera.position.set(x, y, z);
    this.camera.layers.set(LARGE);
    air.uEye.value.set(x, y, z);
  }

  /** Looks around. Nothing may be polished while it does, or it would have to see itself. */
  look(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.air.uRoom.value = null;
    exposed(renderer, MIRROR, () => this.camera.update(renderer, scene));
    this.air.uRoom.value = this.target.texture;
  }
}

