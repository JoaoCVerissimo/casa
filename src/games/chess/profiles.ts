import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

/**
 * What the pieces look like from the side, the way they were first turned in London in 1849, and have been ever since.
 * In metres, from the middle outwards and from the board up. On the table they are turned around that line, and in the
 * book about chess they are printed.
 *
 * Whoever plays looks down on them from half a metre away, where a millimetre is hardly more than a dot. So whatever tells
 * one from another is larger than on a set for the hand: the slot of the bishop, the points of the queen, the cross.
 */
export type Profile = [r: number, y: number][];
const foot = (r: number, neck: number): Profile => [[0, 0], [r, 0], [r * 1.02, 0.0024], [r * 0.99, 0.0048], [r * 0.84, 0.0066], [r * 0.86, 0.0082], [r * 0.62, 0.0128], [neck, 0.0205]];

export const PROFILES: Record<number, Profile> = {
  [PAWN]: [...foot(0.0148, 0.0056), [0.005, 0.0258], [0.0098, 0.028], [0.01, 0.0291], [0.0056, 0.0304]],
  [KNIGHT]: [[0, 0], [0.0178, 0], [0.0181, 0.0024], [0.0176, 0.005], [0.015, 0.0068], [0.0153, 0.0086], [0.0138, 0.0112], [0.0128, 0.014], [0, 0.0142]],
  [BISHOP]: [...foot(0.0174, 0.0064), [0.0056, 0.0335], [0.0118, 0.036], [0.012, 0.0373], [0.007, 0.0388], [0.0078, 0.0402], [0.0106, 0.0452], [0.0108, 0.0494], [0.0094, 0.0544], [0.0062, 0.0596], [0.0024, 0.063]],
  [ROOK]: [...foot(0.0182, 0.0104), [0.0096, 0.0296], [0.0138, 0.0318], [0.014, 0.0331], [0.0126, 0.0344], [0.0142, 0.0368], [0.0146, 0.0402], [0.01, 0.0402], [0.0098, 0.0372], [0, 0.0368]],
  [QUEEN]: [...foot(0.02, 0.008), [0.0064, 0.0446], [0.0134, 0.0474], [0.0137, 0.0489], [0.0082, 0.0504], [0.008, 0.0524], [0.0098, 0.0596], [0.0142, 0.068], [0.0146, 0.069], [0.0122, 0.0688], [0.0086, 0.065], [0.0056, 0.066], [0.004, 0.0694], [0, 0.071]],
  [KING]: [...foot(0.0206, 0.0084), [0.0068, 0.0494], [0.0142, 0.0524], [0.0145, 0.054], [0.0088, 0.0555], [0.0086, 0.0576], [0.0106, 0.0652], [0.0138, 0.0716], [0.0141, 0.073], [0.0122, 0.0746], [0.0072, 0.077], [0.0036, 0.0784], [0, 0.079]],
};
/** What cannot be turned: the head of the horse, and the cross on the king. */
export const HORSE: Profile = [[-0.0124, 0.0135], [-0.0144, 0.021], [-0.0138, 0.03], [-0.0108, 0.0388], [-0.0064, 0.0452], [-0.0034, 0.0484], [-0.001, 0.0556], [0.0018, 0.0492], [0.0062, 0.0462], [0.0112, 0.0404], [0.016, 0.0344], [0.0168, 0.0306], [0.0138, 0.0274], [0.0102, 0.0294], [0.0056, 0.0294], [0.0028, 0.027], [0.0046, 0.0224], [0.009, 0.0182], [0.0108, 0.0135]];
export const CROSS: Profile = [[-0.0022, 0.0778], [0.0022, 0.0778], [0.0016, 0.0826], [0.0066, 0.0816], [0.0066, 0.0868], [0.0016, 0.0858], [0.0024, 0.0914], [-0.0024, 0.0914], [-0.0016, 0.0858], [-0.0066, 0.0868], [-0.0066, 0.0816], [-0.0016, 0.0826]];
/** The balls on top: how large, and how high up. */
export const HEADS: Record<number, readonly [r: number, y: number]> = { [PAWN]: [0.0094, 0.0382], [BISHOP]: [0.0036, 0.0648], [QUEEN]: [0.0046, 0.0734] };
