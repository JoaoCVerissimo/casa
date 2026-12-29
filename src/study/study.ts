import * as THREE from 'three';
import { bookShape, put } from '../casa/books';
import { Clock } from '../casa/clock';
import { frosted, Glow } from '../casa/glow';
import { ReadingLamps } from '../casa/lamp';
import type { Light } from '../casa/light';
import type { Box } from '../casa/plan';
import type { Stand } from '../casa/pose';
import { rug } from '../casa/rug';
import { Shaft } from '../casa/shaft';
import { ball, bent, rod, turned } from '../casa/shapes';
import { carved, decal, litBy, sheetAt, shell, slab, together } from '../casa/shell';
import { Stage } from '../casa/stage';
import { around, View } from '../casa/view';
import type { Sun } from '../lib/sun';
import { BOWLS, CLOCK, knobs, LAMPS, OAK, OPENINGS, OVER, PAINT, plan, PRINT, ROOM, rows, RUG, WINDOW, WINDOWS } from './plan';
import { aqueduct } from './prints';
import { oldBooks, type Taken } from './shelving';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = -10.2;
const X = (ROOM.west + ROOM.east) / 2;
export const stand: Stand = { x: X, eye: 2.05, z: BACK, up: 0.255, down: 0.37, far: BACK - ROOM.north, half: 4, least: 1.9 };

/** Everything in the shell that has a picture on it, or a hole in it. */
const APART = ['floor', 'rug', 'west', 'print'];
/** The room, and the back of every shelf, seen wherever a book is missing. That is the darkest place there is, or the books in the niche would not stand out. */
const walls = () => shell(plan, (tag) => !APART.includes(tag ?? ''), (quad) => {
  for (const r of rows) {
    const b = plan.boxes[r.box]!;
    quad({ ...b, size: b.size.map((d, k) => (k === 1 ? r.clear : d)) as Box['size'], at: [b.at[0], r.foot + r.clear / 2, b.at[2]] },
      'Z', (s, t) => sheetAt(plan, r.box, 'Z', s, t), r.clear > 0.5 ? 0.46 : 0.4, 0.002 - b.size[2] / 2);
  }
});

/** The study, before anybody touches what is in it. */
export class Study {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, ROOM.north]);
  private view = new View([X, 2.1, WINDOWS[1]], around(9));
  private shafts = WINDOWS.map((z) => new Shaft({ at: [ROOM.west, (WINDOW.sill + WINDOW.top) / 2, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, until: ROOM.east }));
  private stone = made({ colour: '#eadcc0', map: frosted(), mapped: 'glow', lit: probe('bowl'), more: { side: THREE.DoubleSide } });
  private lamps: ReadingLamps;
  private glow: Glow;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, taken: readonly Taken[], private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 1.8, -15.2], small, warmth: [1, 0.74, 0.5] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    this.glow = new Glow(scene);
    stage.large(stage.solid(stage.shaped(made(), walls)));
    stage.large(stage.solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan))));
    this.west();
    this.floor();
    this.lamps = new ReadingLamps(stage, made, probe('lamp'), LAMPS);
    this.bowls();
    this.shelve(taken);
    this.handles();
    const print = new THREE.Mesh(decal(plan, boxOf('print'), 'x', [0, 0, 1, 1], 0.0006), made({ map: aqueduct(PRINT.wide, PRINT.high) }));
    print.receiveShadow = true;
    scene.add(this.over(), print, stage.large(this.view.mesh), ...this.shafts.map((s) => s.mesh), this.clock.group);
  }

  /** The wall with the windows in it. */
  private west(): void {
    const { west, north, south, top } = ROOM;
    const { half, sill, top: high } = WINDOW;
    const path = (Kind: typeof THREE.Shape | typeof THREE.Path, points: [number, number][]) => new Kind(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const sheet = path(THREE.Shape, [[-south, 0], [-north, 0], [-north, top], [-south, top]]) as THREE.Shape;
    for (const z of WINDOWS) sheet.holes.push(path(THREE.Path, [[-z - half, sill], [-z - half, high], [-z + half, high], [-z + half, sill]]));
    this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf('west'), 'X', 1, new THREE.ShapeGeometry(sheet).rotateY(Math.PI / 2).translate(west, 0, 0)), made({ skin: PAINT }))));
  }

  private floor(): void {
    const flat = (m: THREE.Mesh) => (this.stage.large(this.stage.solid(m)).castShadow = false);
    flat(new THREE.Mesh(slab(plan, boxOf('floor')), made({ skin: OAK, parquet: 'herringbone' })));
    flat(new THREE.Mesh(slab(plan, boxOf('rug')), made({ map: rug(RUG.wide, RUG.deep, 'blue'), colour: '#e3dccf' })));
  }

  /** Half a globe of milky stone, open at the top. */
  private bowls(): void {
    const { small } = this;
    for (const { x, y, z, r } of BOWLS) {
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(r, small ? 28 : 44, small ? 10 : 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.62, 1), this.stone);
      bowl.position.set(x, y, z);
      this.scene.add(this.stage.large(bowl));
      this.glow.add([x, y - 0.05, z], 1.9);
    }
  }

  /** The light over the niche: a tube on two bent arms. */
  private over(): THREE.Group {
    const { x, y, z, half } = OVER;
    const it = new THREE.Group();
    const back = z - ROOM.north;
    const arms = [-1, 1].flatMap((s) => [
      bent([[0, -0.045, -back], [0, 0.02, -back + 0.035], [0, 0.085, -back + 0.13], [0, 0.075, -0.05], [0, 0.012, 0]], 0.0065, 18, 7).translate(s * half * 0.62, 0, 0),
      turned([[0, 0.012], [0.012, 0.011], [0.021, 0.004], [0.023, 0]], 16).rotateX(Math.PI / 2).translate(s * half * 0.62, -0.045, -back),
    ]);
    const ends = [-1, 1].map((s) => ball(0.0275, 14, 10).scale(0.6, 1, 1).translate(s * half, 0, 0));
    const tube = rod([-half, 0, 0], [half, 0, 0], 0.026, 16, 0.026, 1);
    const metal = together([tube, ...ends, ...arms].map((g) => (g.index ? g.toNonIndexed() : g)), [['position', 3], ['normal', 3]]);
    it.add(this.stage.solid(new THREE.Mesh(metal, made({ skin: 'brass', lit: probe('over') }))));
    // It is open below, towards the books.
    it.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.0145, half * 1.92, 4, 10).rotateZ(Math.PI / 2).translate(0, -0.0155, -0.008), this.lamps.bulb));
    it.position.set(x, y, z);
    for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) this.lamps.glow.add([x + k * half, y - 0.03, z], 0.5);
    return it;
  }

  /** Old books wherever there is nothing else. */
  private shelve(taken: readonly Taken[]): void {
    const { stage } = this;
    const books = stage.whole(stage.large(stage.solid(new THREE.InstancedMesh(bookShape(5, 0.03), made({ bound: true }), 0))));
    books.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
    stage.later(() => put(books, oldBooks(taken)));
  }

  /** Small knobs on the desk. */
  private handles(): void {
    const { stage } = this;
    const shape = turned([[0.006, 0], [0.005, 0.008], [0.012, 0.014], [0.0135, 0.02], [0.009, 0.026], [0, 0.0275]], 12).rotateX(Math.PI / 2);
    shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(knobs.map((k) => k.spot)), 1));
    const all = new THREE.InstancedMesh(shape, made({ skin: 'brass', lit: 'copy' }), knobs.length);
    const m = new THREE.Matrix4();
    knobs.forEach(({ at }, i) => all.setMatrixAt(i, m.makeTranslation(...at)));
    all.frustumCulled = false;
    stage.solid(all);
  }

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps, desk, night } = light;
    // The sky is brightest around the sun, so the west gets more of it in the evening.
    const lean = -Math.sin(sun.from) * Math.min(1, Math.max(0, Math.sin(sun.height) * 3 + 0.2)) * 0.34;
    const l = air.uLight.value;
    const on = Math.min(1, (Math.max(...lamps) / 2.6) * 1.2);
    const day = 1 - on;
    l[0]!.setRGB(sky[0] * 1.0, sky[1] * 0.97, sky[2] * 0.95).multiplyScalar((1 + lean) * (1 + 2.4 * day));
    l[1]!.setRGB(sky[0] * 1.0, sky[1] * 0.93, sky[2] * 0.84).multiplyScalar((1 + lean) * (1 + 3 * day));
    l[2]!.setRGB(lamps[0] * 1.06, lamps[1] * 1.04, lamps[2] * 1.0).multiplyScalar(1 - 0.3 * day);
    l[3]!.setRGB(...desk);
    // The fifth one belongs to the television, see `tv.ts`.
    l[5]!.setRGB(lamps[0] * 0.95, lamps[1] * 0.87, lamps[2] * 0.74).multiplyScalar(1 - 0.3 * day);
    this.stone.emissive.setRGB(1.4, 1.02, 0.6).multiplyScalar(on ** 1.6 * 1.15);
    this.glow.colour.setRGB(0.34, 0.22, 0.1).multiplyScalar(on ** 2 * (0.3 + 0.7 * night));
    this.lamps.light(desk);
    this.view.light(light, sun);
    this.stage.shine(light, sun);
    for (const s of this.shafts) s.set(this.stage.to, light.sun);
  }
}
