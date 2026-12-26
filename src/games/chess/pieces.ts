import type * as THREE from 'three';
import { ball, sawn, turned } from '../../casa/shapes';
import { together } from '../../casa/shell';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

/** The pieces, the way they were first turned in London in 1849, and have been ever since. In metres, standing on the board. */

type Profile = [r: number, y: number][];
const foot = (r: number, neck: number): Profile => [[0, 0], [r, 0], [r * 1.02, 0.0024], [r * 0.99, 0.0048], [r * 0.84, 0.0066], [r * 0.86, 0.0082], [r * 0.62, 0.0128], [neck, 0.0205]];
const one = (...shapes: THREE.BufferGeometry[]) => together(shapes, [['position', 3], ['normal', 3]]);

export function pieces(around: number): Record<number, THREE.BufferGeometry> {
  const lathe = (p: Profile) => turned(p, around);
  const small = Math.max(8, Math.round(around / 2));
  const horse: Profile = [[-0.0112, 0.0135], [-0.0128, 0.021], [-0.0122, 0.029], [-0.0092, 0.0375], [-0.0052, 0.0435], [-0.0024, 0.0468], [-0.0006, 0.0528], [0.0021, 0.0472], [0.0062, 0.0438], [0.0104, 0.0382], [0.0146, 0.0332], [0.0152, 0.0296], [0.0122, 0.027], [0.0092, 0.0286], [0.0052, 0.0284], [0.0026, 0.0264], [0.0042, 0.0222], [0.0082, 0.0182], [0.0098, 0.0135]];
  return {
    [PAWN]: one(lathe([...foot(0.0142, 0.0052), [0.0047, 0.0262], [0.0088, 0.0282], [0.009, 0.0292], [0.0054, 0.0304]]), ball(0.0086, around, Math.round(around * 0.6)).translate(0, 0.0372, 0)),
    [KNIGHT]: one(lathe([[0, 0], [0.0166, 0], [0.0169, 0.0024], [0.0164, 0.005], [0.014, 0.0068], [0.0143, 0.0086], [0.0126, 0.0112], [0.0116, 0.014], [0, 0.0142]]), sawn(horse, 0.0128, 0.0034)),
    [BISHOP]: one(
      lathe([...foot(0.0162, 0.006), [0.0052, 0.034], [0.0106, 0.0364], [0.0108, 0.0376], [0.0066, 0.039], [0.0072, 0.0402], [0.0092, 0.0448], [0.0086, 0.0498], [0.0052, 0.0552], [0.0016, 0.0576]]),
      ball(0.0026, small, small).translate(0, 0.0592, 0),
    ),
    [ROOK]: one(
      lathe([...foot(0.0168, 0.0092), [0.0086, 0.0318], [0.0122, 0.0338], [0.0124, 0.035], [0.0112, 0.0362], [0.0116, 0.0405], [0.0088, 0.0405], [0.0086, 0.0386], [0, 0.0386]]),
      // Six teeth around its top, made of one ring that has been cut.
      ...Array.from({ length: 6 }, (_, i) => {
        const at = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
        const steps = [0, 0.24, 0.48, 0.72];
        return sawn([...steps.map((a) => at(0.0116, a)), ...[...steps].reverse().map((a) => at(0.0087, a))], 0.0052, 0.0004).rotateX(-Math.PI / 2).rotateY((i / 6) * Math.PI * 2).translate(0, 0.0425, 0);
      }),
    ),
    [QUEEN]: one(
      lathe([...foot(0.0186, 0.0074), [0.006, 0.044], [0.0122, 0.0468], [0.0124, 0.0482], [0.0076, 0.0496], [0.0076, 0.0512], [0.0096, 0.0596], [0.0124, 0.0656], [0.0108, 0.0662], [0.0082, 0.0646], [0.0052, 0.0672], [0, 0.0684]]),
      ball(0.0032, small, small).translate(0, 0.0706, 0),
      ...Array.from({ length: 9 }, (_, i) => ball(0.0017, 8, 6).translate(Math.cos((i / 9) * Math.PI * 2) * 0.0116, 0.0662, Math.sin((i / 9) * Math.PI * 2) * 0.0116)),
    ),
    [KING]: one(
      lathe([...foot(0.0192, 0.0078), [0.0064, 0.0486], [0.013, 0.0514], [0.0132, 0.0528], [0.0082, 0.0542], [0.0082, 0.056], [0.0104, 0.0646], [0.0122, 0.0692], [0.0118, 0.0706], [0.0062, 0.0738], [0.0028, 0.0752], [0.0024, 0.0764]]),
      sawn([[-0.0012, 0.0756], [0.0012, 0.0756], [0.0012, 0.0796], [0.0044, 0.0792], [0.0044, 0.0826], [0.0012, 0.0822], [0.0016, 0.0868], [-0.0016, 0.0868], [-0.0012, 0.0822], [-0.0044, 0.0826], [-0.0044, 0.0792], [-0.0012, 0.0796]], 0.0026, 0.0003),
    ),
  };
}
