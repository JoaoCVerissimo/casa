import * as THREE from 'three';
import { ball, sawn, turned } from '../../casa/shapes';
import { together } from '../../casa/shell';
import { CROSS, HEADS, HORSE, type Profile, PROFILES } from './profiles';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

/**
 * The pieces, standing on the board. What they look like from the side is in `profiles.ts`.
 *
 * Every corner has its own `tint`. Where hands have polished the wood for years it is pale, and in the grooves it is dark.
 * Without that, somebody who looks down on them sees sixteen round things in one colour.
 */
type Tone = (x: number, y: number, z: number, i: number) => number;
function toned(shape: THREE.BufferGeometry, tone: Tone): THREE.BufferGeometry {
  const at = shape.attributes.position!.array;
  const tint = new Float32Array(at.length);
  for (let i = 0; i < at.length; i += 3) tint.fill(tone(at[i]!, at[i + 1]!, at[i + 2]!, i / 3), i, i + 3);
  return shape.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
}
const one = (...shapes: THREE.BufferGeometry[]) => together(shapes, [['position', 3], ['normal', 3], ['tint', 3]]);

/** The lamp stands behind the board, on the left. A piece that nobody turns around has its light and its shade for good. */
const LAMP = new THREE.Vector3(-0.5, 0.74, -0.45).normalize();
function beside(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const { normal, tint } = shape.attributes as Record<string, THREE.BufferAttribute>;
  for (let i = 0; i < normal!.count; i++) {
    const much = 0.74 + 0.5 * Math.max(0, normal!.getX(i) * LAMP.x + normal!.getY(i) * LAMP.y + normal!.getZ(i) * LAMP.z);
    tint!.setXYZ(i, tint!.getX(i) * much, tint!.getY(i) * much, tint!.getZ(i) * much);
  }
  return shape;
}

/**
 * How much light gets to every step of a profile. The lamps are above, so whatever sticks out further up keeps it away,
 * and in a corner there is hardly any.
 */
export const worn = (profile: Profile): number[] =>
  profile.map(([r, y], i) => {
    const hidden = profile.reduce((most, [far, up]) => Math.max(most, (far - r) / (Math.abs(up - y) + 0.004) / (up > y ? 1 : 2.4)), 0);
    const [a, b] = [profile[i - 1]?.[0] ?? 0, profile[i + 1]?.[0] ?? 0];
    const corner = i && b ? Math.min(1.4, Math.max(0, (a + b) / 2 - r) / 0.0012) : 0;
    return (r > a && r >= b ? 1.5 : 1.08) / (1 + 0.9 * hidden + 0.6 * corner);
  });
/** Turned on a lathe, and then used for a hundred years. */
function lathe(profile: Profile, around: number): THREE.BufferGeometry {
  const tones = worn(profile);
  return toned(turned(profile, around), (_x, _y, _z, i) => tones[i % profile.length]!);
}

/** How far out a profile is somewhere between two of its steps. */
function out(profile: Profile, y: number): number {
  const i = Math.max(1, profile.findIndex(([, up]) => up >= y));
  const [[r, low], [far, high]] = [profile[i - 1]!, profile[i]!];
  return r + (far - r) * Math.max(0, Math.min(1, (y - low) / (high - low)));
}

/**
 * The mitre of a bishop has a slot across its front, which is where everybody looks at it from. All rings around it are
 * bent until those in the middle lie along the slot. Then it has clean edges, however few there are.
 */
function mitre(profile: Profile, around: number): THREE.BufferGeometry {
  const [low, high] = [profile[0]![1], profile.at(-1)![1]];
  const middle = 0.0508;
  const wide = 0.0017;
  // From above, what shows of the slot is its lower edge. So that one is dark as far as it goes.
  const ys = [low, 0.0418, 0.0435, 0.0453, 0.0472, 0.0483, middle - wide, middle - wide * 0.96, middle - wide * 0.9, middle + wide * 0.9, middle + wide, 0.0538, 0.0552, 0.0572, 0.0592, 0.0612, high];
  const shape = turned(ys.map((y) => [out(profile, y), y]), around);
  const at = shape.attributes.position!;
  const cuts: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const y = ys[i % ys.length]!;
    const angle = (Math.floor(i / ys.length) / around) * Math.PI * 2;
    // A lathe begins in front, and goes around by way of the right.
    const [side, front] = [Math.sin(angle), Math.cos(angle)];
    const near = Math.max(0, 1 - Math.max(0, Math.abs(y - middle) - wide) / 0.0104);
    const up = y - side * 0.0066 * near;
    const inside = Math.abs(y - middle) < wide * 0.98 ? Math.max(0, Math.min(1, (front + 0.25) / 0.4)) : 0;
    const r = out(profile, up) * (Math.abs(y - middle) < wide * 0.93 ? 1 - 0.42 * inside : 1);
    at.setXYZ(i, side * r, up, front * r);
    cuts.push(inside);
  }
  shape.computeVertexNormals();
  return toned(shape, (_x, y, _z, i) => (1.08 + (y > 0.056 ? 0.2 : 0)) * (1 - 0.93 * cuts[i]!) * (y < 0.0415 ? 0.7 : 1));
}

/** The head of the horse is sawn out of a board, and then carved: narrow at the nose, with cheeks, and with a mane down its neck. */
function horse(): THREE.BufferGeometry[] {
  const soft = (from: number, to: number, v: number) => Math.max(0, Math.min(1, (v - from) / (to - from)));
  const head = sawn(HORSE.filter(([, y]) => y < 0.053), 0.0156, 0.0036);
  const at = head.attributes.position!;
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)];
    at.setZ(i, at.getZ(i) * (1.12 - 0.34 * soft(0.0135, 0.0475, y)) * (1 - 0.34 * soft(0.002, 0.016, x) * soft(0.024, 0.028, y)));
  }
  const back = HORSE.filter(([x, y]) => x < -0.003 && y > 0.018);
  // Out for every lock of hair, and in again.
  const hair = back.flatMap(([x, y], i): Profile => {
    const [a, b] = back[i + 1] ?? [x, y];
    return [[x - 0.0008, y], [(x + a) / 2 - 0.0036, (y + b) / 2 + 0.001]];
  });
  const mane = sawn([...hair, ...back.map(([x, y]): [number, number] => [x + 0.0036, y - 0.001]).reverse()], 0.0074, 0.001);
  const pair = (make: (side: number) => THREE.BufferGeometry) => [-1, 1].map(make);
  return [
    toned(head, (x, y) => (y < 0.017 ? 0.62 : x > 0.002 && y < 0.03 ? 0.66 : x > 0.004 ? 1.3 : 1.0)),
    toned(mane, (x, y) => (HORSE.some(([a, b]) => Math.hypot(a - x, b - y) < 0.0016) ? 0.5 : 1.36)),
    ...pair((side) => toned(turned([[0.0029, 0], [0.0027, 0.003], [0.0012, 0.0072], [0, 0.0092]], 8).translate(-0.0012, 0.0464, side * 0.0036), (_x, y) => (y > 0.051 ? 1.5 : 0.7))),
    // Cheeks, eyes and nostrils.
    ...pair((side) => toned(ball(0.0062, 14, 10).scale(1, 1, 0.42).translate(0.0022, 0.0358, side * 0.0052), (_x, y) => (y < 0.0335 ? 0.7 : 1.3))),
    ...pair((side) => toned(ball(0.0018, 8, 6).translate(0.0062, 0.0418, side * 0.0044), () => 0.08)),
    ...pair((side) => toned(ball(0.0012, 8, 6).translate(0.0146, 0.0322, side * 0.0036), () => 0.08)),
  ];
}

export interface Piece {
  body: THREE.BufferGeometry;
  /** What is on top of it is made of the wood of the other side. Some old sets have that, and nobody ever took a queen for a bishop again. */
  tip?: THREE.BufferGeometry;
}

export function pieces(around: number): Record<number, Piece> {
  const small = Math.max(8, Math.round(around / 2));
  const head = (piece: number, across: number, up: number) => {
    const [r, y] = HEADS[piece]!;
    return toned(ball(r, across, up).translate(0, y, 0), (_x, at) => 1.12 + (0.34 * (at - y)) / r);
  };
  const ringed = (many: number, r: number, make: (i: number) => THREE.BufferGeometry) =>
    Array.from({ length: many }, (_, i) => make(i).translate(r, 0, 0).rotateY(((i + 0.5) / many) * Math.PI * 2));
  const turn = (piece: number) => lathe(PROFILES[piece]!, around);
  const bishop = PROFILES[BISHOP]!;
  const neck = bishop.findIndex(([, y]) => y > 0.038);
  return {
    [PAWN]: { body: beside(one(turn(PAWN), head(PAWN, around, Math.round(around * 0.6)))) },
    [KNIGHT]: { body: one(turn(KNIGHT), ...horse()) },
    [BISHOP]: { body: beside(one(lathe(bishop.slice(0, neck + 1), around), mitre(bishop.slice(neck), around))), tip: one(head(BISHOP, small, small)) },
    [ROOK]: {
      body: beside(one(
        turn(ROOK),
        // Six teeth around its top, made of one ring that has been cut.
        ...Array.from({ length: 6 }, (_, i) => {
          const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
          const steps = [0, 0.22, 0.44, 0.66];
          const tooth = sawn([...steps.map((a) => at(0.0146, a)), ...[...steps].reverse().map((a) => at(0.0099, a))], 0.0078, 0.0006);
          return toned(tooth.rotateX(-Math.PI / 2).rotateY((i / 6) * Math.PI * 2).translate(0, 0.0438, 0), (_x, y) => (y > 0.046 ? 1.5 : 0.8));
        }),
      )),
    },
    [QUEEN]: { body: beside(one(turn(QUEEN), ...ringed(8, 0.0136, () => toned(ball(0.0026, 10, 8).translate(0, 0.0698, 0), (_x, y) => (y > 0.0692 ? 1.5 : 0.75))))), tip: one(head(QUEEN, small, small)) },
    [KING]: { body: beside(one(turn(KING))), tip: one(toned(sawn(CROSS, 0.0046, 0.0007), () => 1.1)) },
  };
}
