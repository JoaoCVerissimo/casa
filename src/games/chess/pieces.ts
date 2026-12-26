import type * as THREE from 'three';
import { ball, sawn, turned } from '../../casa/shapes';
import { together } from '../../casa/shell';
import { CROSS, HEADS, HORSE, PROFILES } from './profiles';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

/** The pieces, standing on the board. What they look like from the side is in `profiles.ts`. */
const one = (...shapes: THREE.BufferGeometry[]) => together(shapes, [['position', 3], ['normal', 3]]);

export function pieces(around: number): Record<number, THREE.BufferGeometry> {
  const lathe = (piece: number) => turned(PROFILES[piece]!, around);
  const small = Math.max(8, Math.round(around / 2));
  const head = (piece: number, across: number, up: number) => ball(HEADS[piece]![0], across, up).translate(0, HEADS[piece]![1], 0);
  return {
    [PAWN]: one(lathe(PAWN), head(PAWN, around, Math.round(around * 0.6))),
    [KNIGHT]: one(lathe(KNIGHT), sawn(HORSE, 0.0128, 0.0034)),
    [BISHOP]: one(lathe(BISHOP), head(BISHOP, small, small)),
    [ROOK]: one(
      lathe(ROOK),
      // Six teeth around its top, made of one ring that has been cut.
      ...Array.from({ length: 6 }, (_, i) => {
        const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
        const steps = [0, 0.24, 0.48, 0.72];
        return sawn([...steps.map((a) => at(0.0116, a)), ...[...steps].reverse().map((a) => at(0.0087, a))], 0.0052, 0.0004).rotateX(-Math.PI / 2).rotateY((i / 6) * Math.PI * 2).translate(0, 0.0425, 0);
      }),
    ),
    [QUEEN]: one(
      lathe(QUEEN),
      head(QUEEN, small, small),
      ...Array.from({ length: 9 }, (_, i) => ball(0.0017, 8, 6).translate(Math.cos((i / 9) * Math.PI * 2) * 0.0116, 0.0662, Math.sin((i / 9) * Math.PI * 2) * 0.0116)),
    ),
    [KING]: one(lathe(KING), sawn(CROSS, 0.0026, 0.0003)),
  };
}
