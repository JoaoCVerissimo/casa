import * as THREE from 'three';
import { type Board, bookShape, fill, put } from '../casa/books';
import { Clock } from '../casa/clock';
import { frosted, Glow } from '../casa/glow';
import type { Light } from '../casa/light';
import type { Box, Side } from '../casa/plan';
import type { Stand } from '../casa/pose';
import { ball, turned } from '../casa/shapes';
import { carved, litBy, lookOf, sheetAt, shell, slab } from '../casa/shell';
import { Stage } from '../casa/stage';
import { Fire, Rain } from './alive';
import { Screw } from './bindery/screw';
import { Leaves } from './book/leaves';
import { Shown } from './covers/shown';
import { rug, vellum } from './patterns';
import { BRICK, CLOCK, FLOOR, HEARTH, knobs, LANTERN, OPENINGS, plan, ROOF, ROOM, roofAt, rows, RUG, SHADES, SOOT, WINDOW, X } from './plan';
import { Radio } from './radio/set';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = -10.2;
export const stand: Stand = { x: X, eye: 1.86, z: BACK, up: 0.3, down: 0.36, far: BACK - ROOM.north, half: 3.1, least: 1.3 };

/** Everything in the shell that is not simply made of wood. */
const APART = ['floor', 'north', 'south', 'brick', 'breast', 'soot'];
/** All the rest, and the back of every shelf, seen wherever a book is missing. */
const wood = () => shell(plan, (tag) => !APART.includes(tag ?? ''), (quad) => {
  for (const { box, side, from: [, foot], clear } of rows) {
    const it = plan.boxes[box]!;
    const b: Box = { ...it, size: [it.size[0], clear, it.size[2]], at: [it.at[0], foot + clear / 2, it.at[2]] };
    const { axis, sign } = lookOf(side);
    quad(b, side, (s, t) => sheetAt(plan, box, side, s, t), 0.42, -sign * (b.size[axis]! / 2 - 0.002));
  }
});

/** The reading room, before anybody opens a book. */
export class Reading {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, CLOCK.z]);
  private shades = made({ colour: '#e3cfa2', map: vellum(), mapped: 'glow', lit: probe('shade'), more: { side: THREE.DoubleSide } });
  private glass = made({ colour: '#e9ddc4', map: frosted(), mapped: 'glow', lit: probe('lantern') });
  private glow: Glow;
  readonly shown = new Shown();
  readonly radio: Radio;
  readonly press = new Screw();
  /** The book that lies open on the table. */
  readonly leaves: Leaves;
  readonly fire: Fire;
  readonly rain: Rain;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, private small: boolean, seen: () => boolean, still: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 1.5, -14.6], small, warmth: [1, 0.7, 0.44] });
    const { stage } = this;
    const scene = (this.scene = stage.scene);
    const solid = <T extends THREE.Object3D>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Object3D>(m: T): T => stage.large(m);
    this.glow = new Glow(scene);
    large(solid(stage.shaped(made(), wood)));
    large(solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan, (tag) => tag !== 'roof'))));
    large(solid(stage.shaped(made({ lit: 'corners', boards: 0.1 }), () => carved(plan, (tag) => tag === 'roof'))));
    for (const [skin, name] of [[BRICK, 'brick'], [SOOT, 'soot']] as const) large(solid(stage.shaped(made({ skin, bricks: true }), () => shell(plan, (tag) => tag === name))));
    this.walls();
    this.floor();
    this.lamps();
    this.handles();
    this.shelve();
    this.fire = new Fire(seen, still);
    this.rain = new Rain(seen, still);
    this.radio = new Radio(small);
    this.leaves = new Leaves(renderer, small);
    scene.add(this.clock.group, this.fire.group, this.rain.group, this.shown.group, this.radio.group, this.press.group, this.leaves.group);
  }

  /** The two ends of the house, as high as the roof, and the front of the chimney with a hole for the fire. */
  private walls(): void {
    const { north, south } = ROOM;
    const gable = (z: number) => {
      const it = new THREE.Shape([[-ROOF.half, 0], [ROOF.half, 0], [ROOF.half, ROOF.knee], [0, roofAt(0)], [-ROOF.half, ROOF.knee]].map(([x, y]) => new THREE.Vector2(x, y)));
      if (z !== north) return it;
      const [a, b] = [WINDOW.x - X - WINDOW.half, WINDOW.x - X + WINDOW.half];
      it.holes.push(new THREE.Path([[a, WINDOW.sill], [a, WINDOW.top], [b, WINDOW.top], [b, WINDOW.sill]].map(([x, y]) => new THREE.Vector2(x, y))));
      return it;
    };
    const plaster = made({ skin: 'plaster', colour: '#cdb68c' });
    const add = (tag: string, side: Side, g: THREE.BufferGeometry, material: THREE.Material) => this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf(tag), side, 1, g), material)));
    add('north', 'Z', new THREE.ShapeGeometry(gable(north)).translate(X, 0, north), plaster);
    add('south', 'z', new THREE.ShapeGeometry(gable(south)).rotateY(Math.PI).translate(X, 0, south), plaster);
    const { half, spring, low, face, at } = HEARTH;
    const front = plan.boxes[boxOf('breast')]!;
    const [wide, high] = [front.size[0] / 2, front.size[1]];
    const sheet = new THREE.Shape([[-wide, 0], [wide, 0], [wide, high], [-wide, high]].map(([x, y]) => new THREE.Vector2(x, y)));
    const hole = new THREE.Path().moveTo(-half, low).lineTo(-half, spring);
    for (let i = 1; i <= 16; i++) hole.lineTo(half * (i / 8 - 1), at(half * (i / 8 - 1)));
    sheet.holes.push(hole.lineTo(half, low).closePath() as THREE.Path);
    add('breast', 'Z', new THREE.ShapeGeometry(sheet).translate(X, 0, face), made({ skin: front.skin, bricks: true }));
  }

  private floor(): void {
    const i = boxOf('floor');
    const flat = (m: THREE.Mesh) => (this.stage.large(this.stage.solid(m)).castShadow = false);
    flat(new THREE.Mesh(slab(plan, i), made({ skin: FLOOR, parquet: 'planks' })));
    const { x, z, wide, deep, turn } = RUG;
    flat(new THREE.Mesh(litBy(plan, i, 'Y', 1, new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).rotateY(turn).translate(x, 0.007, z)), made({ map: rug(wide, deep), colour: '#e2d8c6' })));
  }

  private lamps(): void {
    const { stage, small } = this;
    for (const { at: [x, y, z], r, high } of SHADES) {
      const it = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r, high, small ? 28 : 44, 1, true), this.shades);
      it.position.set(x, y, z);
      this.scene.add(stage.large(it));
      this.glow.add([x, y, z], r * 6);
    }
    const { x, y, z, r } = LANTERN;
    const light = new THREE.Mesh(ball(r, small ? 16 : 24, 14).scale(1, 1.32, 1), this.glass);
    light.position.set(x, y, z);
    this.scene.add(stage.large(light));
    this.glow.add([x, y, z], 0.5);
  }

  /** Old books on every shelf that has no others. */
  private shelve(): void {
    const { stage } = this;
    const books = stage.whole(stage.large(stage.solid(new THREE.InstancedMesh(bookShape(5, 0.03), made({ bound: true }), 0))));
    books.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
    stage.later(() => {
      const boards = rows.map(({ from: [x, y, z], long, turn, clear, box, side }): Board => {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        const [[x0, y0], [x1, y1]] = [sheetAt(plan, box, side, 0, 0), sheetAt(plan, box, side, 1, 1)];
        // On the west side, the sheet runs the other way.
        const back = side === 'X';
        return {
          gaps: [[0, long]],
          clear,
          turn,
          at: (along, out) => [x + c * along + s * out, y, z - s * along + c * out],
          share: (from, to, high) => [x0 + ((back ? long - from : from) / long) * (x1 - x0), y0, ((back ? from - to : to - from) / long) * (x1 - x0), Math.min(1, high / clear) * (y1 - y0)],
        };
      });
      put(books, fill(boards, 1931));
    });
  }

  /** Small knobs on all those doors. */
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

  /** Sets the time of day. It never stops raining, so there is no sun, and what comes in is grey. */
  light(light: Light): void {
    const { sky, lamps, night } = light;
    const l = air.uLight.value;
    const grey = (sky[0] + sky[1] + sky[2]) / 3;
    const dull = sky.map((v) => (v * 0.5 + grey * 0.5) * 1.5) as [number, number, number];
    l[0]!.setRGB(dull[0] * 0.92, dull[1] * 1.0, dull[2] * 1.08);
    l[1]!.setRGB(dull[0] * 1.0, dull[1] * 0.96, dull[2] * 0.88);
    // Under a roof it is never quite light, so the lamps are always on.
    const on = 0.7 + 0.3 * Math.min(1, Math.max(...lamps) / 2.35);
    l[2]!.setRGB(2.6 * on, 2.1 * on, 1.46 * on);
    l[3]!.setRGB(2.5 * on, 1.86 * on, 1.2 * on);
    const fire = 0.85 + 0.15 * night;
    l[4]!.setRGB(2.9 * fire, 1.56 * fire, 0.66 * fire);
    l[5]!.setRGB(2.4 * fire, 1.3 * fire, 0.6 * fire);
    this.shades.emissive.setRGB(1.3, 0.82, 0.38).multiplyScalar(on ** 1.3 * 1.25);
    this.glass.emissive.setRGB(1.5, 1.05, 0.56).multiplyScalar(on ** 1.4 * 1.2);
    this.glow.colour.setRGB(0.36, 0.21, 0.085).multiplyScalar(on ** 2 * (0.35 + 0.65 * night));
    this.rain.light(light);
    this.leaves.settle();
    this.stage.shine({ ...light, sun: [0, 0, 0] }, { height: -1, from: 0 } as never);
  }
}
