import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import { ease } from '../../casa/gadget';
import { FLAT, put, type Front } from '../../games/front';
import { ACROSS, DOWN } from '../../games/patience/faces';
import { CARD as PRINTED } from '../../games/patience/layout';
import { sheet } from '../../games/patience/paper';
import type { Card } from '../../games/patience/rules';
import { sound } from '../../games/sounds';
import { made } from '../stuff';
import { pictures } from './pictures';

/** The cards on a small table, and how they get from one place to another. Where they belong is up to whoever plays there. */

/** A card that nobody here knows. */
export const NONE_YET = -1;
/** How thick a card is. They would be thinner, but then nobody could see which one is on top. */
export const THICK = 0.0005;
/** Whatever takes no longer than that is hardly a movement, and makes no sound. In seconds. */
export const SHORT = 0.13;
const HIGH = PRINTED.high / PRINTED.wide;
/** They lie in the light of the lamps on the walls. */
const WHITE = '#ddd6c8';

/** How something lies, in metres from the middle of the table: x to the right, z towards whoever looks. */
export interface Lying {
  x: number;
  y: number;
  z: number;
  wide: number;
  tilt: number;
  /** 0 on its back, 1 on its face. */
  up: number;
}
export interface Goal extends Lying {
  long: number;
  wait: number;
}
/** One card: which one it is, and where it goes. */
export interface Paper {
  card: Card;
  now: Lying;
  was: Lying;
  goals: Goal[];
  gone: number;
}

export const lying = ({ at: [x, z], tilt }: { at: readonly [x: number, z: number]; tilt: number }, wide: number, up: boolean, y: number): Lying => ({ x, y, z, wide, tilt, up: Number(up) });
const same = (a: Lying, b: Lying) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) + Math.abs(a.y - b.y) + Math.abs(a.wide - b.wide) < 1e-6 && a.up === b.up && a.tilt === b.tilt;

/** Sends a card somewhere, or puts it there at once. */
export function send(it: Paper, goal: Goal, now: boolean): void {
  if (now) {
    it.now = { ...goal };
    it.goals = [];
    it.gone = 0;
    return;
  }
  const last = it.goals.at(-1);
  if (same(last ?? it.now, goal)) return;
  // Whatever has not set out yet can still go somewhere else.
  if (last && (it.goals.length > 1 || it.gone === 0)) it.goals[it.goals.length - 1] = { ...goal, wait: last.wait, long: last.long };
  else {
    it.goals = [goal];
    it.gone = 0;
  }
}

interface Looks {
  /** The middle of the table, and how high it is. */
  on: { x: number; z: number; top: number };
  /** The light there. */
  lit: number[][];
  small: boolean;
  /** How high it is below a card that lies like that. */
  under(it: { at: readonly [x: number, z: number]; tilt: number }, wide: number): number;
  /** Whether there is a ring around that card. */
  ringed(card: Card): boolean;
  /** Whether that one throws a shadow of its own, although it lies among others. */
  lone(i: number): boolean;
}

export class Papers<It extends Paper> {
  private readonly tile: THREE.InstancedBufferAttribute;
  private readonly fronts: THREE.InstancedMesh;
  private readonly backs: THREE.InstancedMesh;
  private readonly shades: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;

  constructor(front: Front, readonly all: readonly It[], private readonly looks: Looks) {
    const { length } = all;
    const paper = { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.3 } as const;
    const { faces, back, soft, frame } = pictures(looks.small);
    const shape = sheet(1);
    this.tile = new THREE.InstancedBufferAttribute(new Float32Array(length * 4), 4);
    shape.setAttribute('tile', this.tile);
    this.fronts = front.many(shape, made({ map: faces, tiles: true, colour: WHITE, skin: paper, lit: looks.lit }), length);
    this.backs = front.many(sheet(-1), made({ map: back, colour: WHITE, skin: paper, lit: looks.lit }), length);
    this.shades = front.many(FLAT, new Bright({ color: '#050302', map: soft, transparent: true, opacity: 0.42, depthWrite: false }), length, -1);
    // Around the card that takes the trick, and the one somebody is about to play.
    this.rings = front.many(FLAT, new Bright({ map: frame, color: '#ffcf5a', transparent: true, depthWrite: false }), 2, 2);
  }

  /** Moves everything along. Says whether anything is still on its way. */
  move(dt: number): boolean {
    let busy = false;
    for (const it of this.all) {
      const [goal] = it.goals;
      if (!goal) continue;
      busy = true;
      if ((goal.wait -= dt) > 0) continue;
      if (it.gone === 0) {
        it.was = { ...it.now };
        if (goal.long > SHORT) sound('card', goal.up ? 0.5 : 0.25);
      }
      it.gone = Math.min(1, it.gone + dt / goal.long);
      const [t, a, b] = [ease(it.gone), it.was, goal];
      const at = (k: keyof Lying, s = t) => a[k] + (b[k] - a[k]) * s;
      const far = Math.hypot(b.x - a.x, b.z - a.z);
      it.now = { x: at('x'), y: at('y') + Math.sin(t * Math.PI) * Math.min(0.05, far * 0.14 + (a.up === b.up ? 0 : 0.03)), z: at('z'), wide: at('wide'), tilt: at('tilt'), up: at('up', Math.min(1, t * 1.15)) };
      if (it.gone < 1) continue;
      const { long: _, wait: __, ...end } = goal;
      it.now = end;
      it.goals.shift();
      it.gone = 0;
    }
    return busy;
  }

  private readonly turn = new THREE.Quaternion();
  private readonly flip = new THREE.Quaternion();
  draw(): void {
    const { tile, fronts, backs, shades, rings, turn, flip, looks: { on: { x: X, z: Z, top: TOP }, under, ringed, lone } } = this;
    let [dark, ring] = [0, 0];
    this.all.forEach(({ card, now: it, goals }, k) => {
      const grow = it.wide / PRINTED.wide;
      flip.setFromAxisAngle(AHEAD, (1 - it.up) * Math.PI);
      turn.setFromAxisAngle(UPRIGHT, it.tilt).multiply(flip);
      put(fronts, k, X + it.x, TOP + it.y, Z + it.z, turn, grow, 1, grow);
      put(backs, k, X + it.x, TOP + it.y, Z + it.z, turn, grow, 1, grow);
      const i = Math.max(0, card);
      tile.setXYZW(k, (i % ACROSS) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1) / DOWN, 1 / ACROSS, 1 / DOWN);
      turn.setFromAxisAngle(UPRIGHT, it.tilt);
      // A pack throws one shadow, and so do cards in somebody's hand.
      const high = Math.max(0, it.y - 0.012);
      if (it.up > 0 || goals.length > 0 || lone(k)) put(shades, dark++, X + it.x + 0.002 + high * 0.2, TOP + 0.0005 + under({ at: [it.x, it.z], tilt: it.tilt }, it.wide), Z + it.z + 0.003 + high * 0.4, turn, it.wide * 1.18 + high, 1, it.wide * HIGH * 1.13 + high);
      if (it.up === 1 && card !== NONE_YET && ringed(card) && ring < 2) put(rings, ring++, X + it.x, TOP + it.y + 0.0004, Z + it.z, turn, it.wide * 1.07, 1, it.wide * HIGH * 1.05);
    });
    [shades.count, rings.count] = [dark, ring];
    for (const it of [fronts, backs, shades, rings]) it.instanceMatrix.needsUpdate = true;
    tile.needsUpdate = true;
  }
}
const [AHEAD, UPRIGHT] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
