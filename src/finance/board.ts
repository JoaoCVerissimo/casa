import * as THREE from 'three';
import { Flaps } from '../casa/flaps';
import { decal } from '../casa/shell';
import type { Stage } from '../casa/stage';
import { GLYPHS, type Line, PRICES, WIDE, WORDS } from './lines';
import { headings } from './patterns';
import { BOARD, cellAt, COLUMNS, FACE, GLIMPSES, plan } from './plan';
import { made } from './stuff';

const ACROSS = WIDE.reduce((sum, n) => sum + n, 0);

/** What a change looks like, multiplied by what is printed there: down, nothing, up. */
const WAYS = { [-1]: new THREE.Color(1, 0.42, 0.31), 0: new THREE.Color(0.8, 0.78, 0.74), 1: new THREE.Color(0.6, 0.9, 0.52) } as const;
const WHITE = new THREE.Color(1, 1, 1);

/** Which light is closest to a letter. */
function glimpse(row: number, x: number): number {
  const all = GLIMPSES[row]!;
  const k = ((x - BOARD.x) / (COLUMNS.at(-1)![1] - COLUMNS[0]![0]) + 0.5) * all.length;
  return all[Math.min(all.length - 1, Math.max(0, Math.floor(k)))]!;
}

/** The board on the wall. It says what `lines.ts` tells it to. */
export class Board {
  readonly flaps: Flaps;
  private ways = new Int8Array(BOARD.rows);
  /** The line somebody points at. */
  private over: number | null = null;

  constructor(stage: Stage) {
    const cells = Array.from({ length: BOARD.rows * ACROSS }, (_, cell) => {
      const [row, col] = [Math.floor(cell / ACROSS), cell % ACROSS];
      const [x, y] = cellAt(row, col);
      return { at: [x, y, BOARD.z] as [number, number, number], spot: glimpse(row, x), drum: col < WIDE[0] + WIDE[1] ? WORDS : PRICES };
    });
    this.flaps = new Flaps(stage.scene, made, cells, ACROSS, BOARD.wide, BOARD.high, GLYPHS);
    this.flaps.colour = (cell) => (cell % ACROSS < ACROSS - WIDE[3] ? WHITE : WAYS[this.ways[Math.floor(cell / ACROSS)] as -1 | 0 | 1]);
    this.flaps.bright = (cell) => (Math.floor(cell / ACROSS) === this.over ? 1.45 : 1);

    // What the columns are, in gold.
    const i = plan.boxes.findIndex((b) => b.tag === 'board');
    const wide = FACE.half * 2;
    const [t0, t1] = [(BOARD.top + 0.022 - FACE.low) / (FACE.high - FACE.low), (FACE.high - 0.03 - FACE.low) / (FACE.high - FACE.low)];
    const names = (['Symbol', 'Name', 'Price', 'In a day'] as const).map((text, k) => {
      const [from, to] = COLUMNS[k]!;
      const align = k > 1 ? ('right' as const) : ('left' as const);
      return { text, align, at: ((align === 'left' ? from + 0.012 : to - 0.012) - BOARD.x + FACE.half) / wide };
    });
    stage.scene.add(new THREE.Mesh(decal(plan, i, 'Z', [0, t0, 1, t1], 0.001), made({ map: headings(names, wide, (t1 - t0) * (FACE.high - FACE.low)) })));
  }

  /** Says what should be on it. Every line begins a moment after the one above it. */
  show(lines: readonly Line[]): void {
    for (let row = 0; row < BOARD.rows; row++) {
      const { text, way } = lines[row] ?? { text: '', way: 0 };
      // Zero is not a direction, but whoever goes blank keeps the colour until it is gone.
      if (text.trim() && this.ways[row] !== way) {
        this.ways[row] = way;
        // Some of the letters may be the same as before. They do not move, but they need the other colour as well.
        this.flaps.repaint(row);
      }
      this.flaps.drums.write(row, text, row * 0.07);
    }
  }

  /** Somebody points at a line, or at none of them any more. It gets a little more light. */
  point(row: number | null): void {
    if (row === this.over) return;
    for (const r of [row, this.over]) if (r !== null) this.flaps.repaint(r);
    this.over = row;
  }

  /** Lets the flaps fall. Gives back where something has changed, if it has. */
  update(dt: number, still = false): THREE.Box3 | false {
    return this.flaps.update(dt, still);
  }
}
