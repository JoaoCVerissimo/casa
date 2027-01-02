import * as THREE from 'three';
import { ball, ring, rod, sawn, turned } from '../../casa/shapes';
import { BED, IRON, onPress, PRESS } from '../plan';
import { made, probe } from '../stuff';

/** What moves in the press: the wheel, its screw, the plate at the end of it, and the book below. */

/** How far the plate goes down, in metres, and how often the wheel goes round for that. */
const WAY = 0.034;
const ROUNDS = 3.5;
const PLATE = 0.014;
const QUIET = new THREE.Color('#4a3d31');
/** How thick the book still is when the press is shut. */
const FLAT = 0.9;

export class Screw {
  readonly group = new THREE.Group();
  /** From 0 to 1: how far it is shut, and how far it should be. */
  private at = 0;
  private to = 0;
  /** Once it is shut, it opens again. */
  private over = false;
  private stale = true;
  private turns = new THREE.Group();
  private plate = new THREE.Group();
  private book = new THREE.Group();
  private cloth = made({ skin: { colour: '#5c6b4f', grain: 'leather', depth: 0.3, gloss: 0.2 }, lit: probe('press') });

  constructor() {
    const { group, turns, plate, book } = this;
    group.position.set(...onPress(0, 0, 0));
    group.rotation.y = PRESS.turn;
    const lit = probe('press');
    const iron = made({ skin: IRON, lit });
    const steel = made({ skin: { colour: '#8a8378', grain: 'straight', depth: 0.12, gloss: 0.7 }, lit });
    const brass = made({ skin: 'brass', lit });
    const paper = made({ skin: { colour: '#d9c9a4', grain: 'straight', depth: 0.3, gloss: 0 }, lit });
    const add = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const it = new THREE.Mesh(g, m);
      it.position.set(x, y, z);
      to.add(it);
      return it;
    };

    // Everything above is counted from the lower end of the screw.
    const long = PRESS.high + 0.052 - BED.top - BED.book;
    const threads: [number, number][] = [];
    for (let y = 0; y < long - 0.03; y += 0.0056) threads.push([0.0098, y], [0.0078, y + 0.0028]);
    add(turns, turned([...threads, [0.0088, long - 0.03], [0.0088, long]], 16), steel);
    const top = long + 0.004;
    const r = 0.088;
    add(turns, ring(r, 0.0062, 46, 10).rotateX(Math.PI / 2), brass, 0, top, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      add(turns, rod([0, 0, 0], [Math.cos(a) * r, 0, Math.sin(a) * r], 0.0052, 8, 0.0042, 3), iron, 0, top, 0);
    }
    add(turns, turned([[0.017, -0.012], [0.018, -0.006], [0.018, 0.007], [0.011, 0.013], [0.0105, 0.018], [0, 0.021]], 20), iron, 0, top, 0);
    add(turns, turned([[0.004, 0], [0.004, 0.006], [0.0085, 0.012], [0.0095, 0.022], [0.007, 0.031], [0, 0.034]], 14), iron, r * 0.99, top + 0.004, 0);

    const [w, d] = [PRESS.wide - 0.075, PRESS.deep - 0.03];
    add(plate, sawn([[-w / 2, 0], [w / 2, 0], [w / 2, PLATE * 0.7], [w / 2 - 0.006, PLATE], [-w / 2 + 0.006, PLATE], [-w / 2, PLATE * 0.7]], d, 0.002), iron);
    add(plate, turned([[0.03, PLATE], [0.028, PLATE + 0.006], [0.016, PLATE + 0.012], [0.0098, PLATE + 0.013]], 20), iron);
    add(plate, ball(0.011, 12, 8), steel, 0, PLATE + 0.01, 0);

    // Its spine looks into the room, and a ribbon hangs out of it.
    const [bw, bd, thick] = [0.19, 0.14, BED.book];
    const board = sawn([[-bw / 2, 0], [bw / 2, 0], [bw / 2, 0.0032], [-bw / 2, 0.0032]], bd, 0.001);
    add(book, board, this.cloth);
    add(book, board, this.cloth, 0, thick - 0.0032, 0);
    add(book, sawn([[-bw / 2 + 0.004, 0.0032], [bw / 2 - 0.004, 0.0032], [bw / 2 - 0.004, thick - 0.0032], [-bw / 2 + 0.004, thick - 0.0032]], bd - 0.012, 0.0005), paper, 0, 0, -0.003);
    const spine = Array.from({ length: 9 }, (_, i): [number, number] => [Math.sin((i / 8) * Math.PI) * 0.007, (i / 8) * thick]);
    add(book, sawn([[-0.002, 0], ...spine, [-0.002, thick]], bw, 0.0006).rotateY(-Math.PI / 2), this.cloth, 0, 0, bd / 2);
    for (const x of [-0.07, -0.055, 0.055, 0.07]) add(book, sawn([[0, 0.001], ...spine.map(([a, b]): [number, number] => [a + 0.0006, b]), [0, thick - 0.001]], 0.0022, 0.0001).rotateY(-Math.PI / 2), brass, x, 0, bd / 2);
    book.position.y = BED.top;
    plate.name = 'plate';
    group.add(turns, plate, book);
  }

  /** How far the book is that is being bound. Nobody is that fast with a wheel, so even a short one gets a whole turn. */
  press(share: number | null): void {
    this.over = share === 1;
    this.to = share === null ? 0 : 0.2 + 0.8 * share;
  }

  /** The cloth of the book that is in it. */
  dress(colour: string): void {
    // So close to the fire, every colour gets louder.
    this.cloth.color.set(colour).lerp(QUIET, 0.3);
    this.stale = true;
  }

  /** Moves it along. False if nothing has. */
  update(dt: number, still: boolean): boolean {
    const { at } = this;
    if (this.over && at > 0.985) {
      this.over = false;
      this.to = 0;
    }
    const { to } = this;
    // A hand on a wheel is steady, and takes its time.
    const next = still || Math.abs(to - at) < 0.0015 ? to : at + (to - at) * (1 - Math.exp(-dt * 2.6));
    if (next === at && !this.stale) return false;
    this.at = next;
    this.stale = false;
    const thin = 1 - (1 - FLAT) * Math.max(0, (next - 0.8) / 0.2);
    const foot = BED.top + BED.book + WAY * (1 - next) - BED.book * (1 - thin);
    this.book.scale.y = thin;
    this.plate.position.y = foot;
    this.turns.position.y = foot + PLATE;
    this.turns.rotation.y = -next * ROUNDS * Math.PI * 2;
    return true;
  }
}
