import type { Lines } from '../score.ts';

/** One piece on the shelf. CONTRIBUTING.md says how to add another one, and `pieces.test.ts` looks after the rules. */
export interface Piece extends Lines {
  id: string;
  title: string;
  composer: string;
  /** From when to when they lived, or nothing if nobody knows who it was. */
  lived: [born: number, died: number] | null;
  year: string;
  /** From 1, which is a few notes, to 5. */
  level: 1 | 2 | 3 | 4 | 5;
  added: string;
  text: string;
  /** What it is taken from. */
  from: string;
  rights: string;
  source: string;
}

const files = import.meta.glob<Omit<Piece, 'id'>>('./*/piece.json', { eager: true, import: 'default' });
/** All of them, the easiest ones first. */
export const PIECES: readonly Piece[] = Object.entries(files)
  .map(([path, it]) => ({ ...it, id: path.split('/')[1]! }))
  .sort((a, b) => a.level - b.level || a.right.join().length - b.right.join().length);
