import { describe, expect, it } from 'vitest';
import { CHESS } from '../plan';
import { pieces, worn } from './pieces';
import { PROFILES } from './profiles';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

const ALL = { pawn: PAWN, knight: KNIGHT, bishop: BISHOP, rook: ROOK, queen: QUEEN, king: KING };
const set = pieces(30);
const list = (sort: number, name: string) => [set[sort]!.body, set[sort]!.tip].flatMap((it) => [...(it?.attributes[name]!.array ?? [])]);
const highest = (sort: number) => Math.max(...list(sort, 'position').filter((_, i) => i % 3 === 1));

describe('the chess pieces', () => {
  it.each(Object.entries(ALL))('has a %s that stands on its square, and does not reach into the next one', (_, sort) => {
    const at = list(sort, 'position');
    expect(at.every(Number.isFinite)).toBe(true);
    expect(Math.min(...at.filter((_, i) => i % 3 === 1))).toBeCloseTo(0, 5);
    const far = Math.max(...at.flatMap((x, i) => (i % 3 ? [] : [Math.hypot(x, at[i + 2]!)])));
    expect(far).toBeLessThan(CHESS.square / 2);
    // A foot that is too small looks lost on its square.
    expect(far).toBeGreaterThan(CHESS.square * 0.27);
  });

  it('puts them in the order everybody knows, and the king is the tallest', () => {
    const heights = [PAWN, ROOK, KNIGHT, BISHOP, QUEEN, KING].map(highest);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
  });

  it('gives those three a tip in the other wood that look alike from above', () => {
    for (const [name, sort] of Object.entries(ALL)) expect(!!set[sort]!.tip, name).toBe(['bishop', 'queen', 'king'].includes(name));
    // It has to be on top, or nobody sees it.
    for (const sort of [BISHOP, QUEEN, KING]) expect(Math.max(...[...set[sort]!.tip!.attributes.position!.array].filter((_, i) => i % 3 === 1))).toBe(highest(sort));
  });

  it.each(Object.entries(ALL))('has polished edges and dark grooves on a %s', (_, sort) => {
    const tones = list(sort, 'tint');
    expect(tones.every((it) => it > 0 && it < 2)).toBe(true);
    expect(Math.max(...tones) / Math.min(...tones)).toBeGreaterThan(2.5);
  });

  it('knows an edge from a groove', () => {
    const king = PROFILES[KING]!;
    const tones = worn(king);
    const [edge, neck] = [king.findIndex(([, y]) => y === 0.054), king.findIndex(([, y]) => y === 0.0494)];
    expect(tones[edge]).toBeGreaterThan(tones[neck]! * 2);
  });

  it('cuts the slot of the bishop into its front, and not into its back', () => {
    const { position, tint } = set[BISHOP]!.body.attributes;
    const dark = Array.from({ length: position!.count }, (_, i) => i).filter((i) => position!.getY(i) > 0.042 && tint!.getX(i) < 0.2);
    expect(dark.length).toBeGreaterThan(20);
    for (const i of dark) expect(position!.getZ(i)).toBeGreaterThan(-0.003);
  });
});
