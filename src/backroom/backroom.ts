import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { frosted, Glow } from '../casa/glow';
import { handles } from '../casa/handles';
import { ReadingLamps } from '../casa/lamp';
import type { Light } from '../casa/light';
import type { Side } from '../casa/plan';
import { Parts } from '../casa/parts';
import type { Stand } from '../casa/pose';
import { rug } from '../casa/rug';
import { ball, moved, rod, turned } from '../casa/shapes';
import { carved, decal, litBy, shell, slab } from '../casa/shell';
import { Stage } from '../casa/stage';
import type { Sun } from '../lib/sun';
import { CARD, SPOTS } from './poker/layout';
import { baize, damask, felt, four, royal, stained } from './patterns';
import { BAIZE, BEAM, CLOCK, FELT, FIELD, knobs, LAMP, OAK, OPENINGS, oval, plan, PRINTS, READING, ROOM, RUG, SCONCES, TABLE, X } from './plan';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = ROOM.south - 0.85;
export const stand: Stand = { x: X, eye: 1.95, z: BACK, up: 0.25, down: 0.47, far: BACK - ROOM.north, half: 3.75, least: 1.8 };

/** How far the lamp goes up when somebody wants to see the table from above. Its rods go into the beam. */
export const LIFT = 0.88;

/** Everything in the shell that has a picture on it. */
const APART = ['floor', 'rug', 'north', 'west', 'east', 'felt', 'baize', 'pair', ...PRINTS.map((p) => p.tag as string)];

/** The room behind the bookcase, before anybody sits down. */
export class Backroom {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, ROOM.north]);
  /** The lamp over the table. It goes up when somebody wants to play. */
  readonly lamp = new THREE.Group();
  private glass = made({ colour: '#6b5233', map: stained(), mapped: 'glow', lit: probe('lamp') });
  /** The same from below, where the light is. */
  private inside = made({ colour: '#e2cfa4', lit: probe('lamp'), more: { side: THREE.BackSide } });
  private linen = made({ colour: '#d8b98a', map: frosted(), mapped: 'glow', lit: probe('sconce'), more: { side: THREE.DoubleSide } });
  private bulbs = new Bright();
  private reading: ReadingLamps;
  private glow: Record<'table' | 'walls', Glow>;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 1.7, -23.2], small, warmth: [1, 0.7, 0.46] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    this.glow = { table: new Glow(this.lamp), walls: new Glow(scene) };
    stage.large(stage.solid(stage.shaped(made(), () => shell(plan, (tag) => !APART.includes(tag ?? '')))));
    stage.large(stage.solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan))));
    this.walls();
    this.flat();
    this.lamps();
    this.reading = new ReadingLamps(stage, made, probe('reading'), [{ x: READING.x, y: READING.y + 0.37, z: READING.z }]);
    handles(stage, made, knobs);
    scene.add(this.clock.group, this.lamp);
  }

  /** Red paper on three of them. Nobody ever sees the fourth. */
  private walls(): void {
    const { west, east, north, south, top } = ROOM;
    const paper = made({ map: damask() });
    const sheet = (from: number, to: number) => new THREE.ShapeGeometry(new THREE.Shape([[from, 0], [to, 0], [to, top], [from, top]].map(([x, y]) => new THREE.Vector2(x, y))));
    const add = (tag: string, side: Side, g: THREE.BufferGeometry) => this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf(tag), side, 1, g), paper)));
    add('west', 'X', sheet(-south, -north).rotateY(Math.PI / 2).translate(west, 0, 0));
    add('east', 'x', sheet(north, south).rotateY(-Math.PI / 2).translate(east, 0, 0));
    add('north', 'Z', sheet(west, east).translate(0, 0, north));
    const [suits, frames] = [four(), { king: royal(12, 0), queen: royal(11, 1) } as Record<string, THREE.Texture>];
    for (const { tag, wall } of PRINTS) {
      const it = new THREE.Mesh(decal(plan, boxOf(tag), wall === 'north' ? 'Z' : wall === 'west' ? 'X' : 'x', [0, 0, 1, 1], 0.0006), made({ map: frames[tag] ?? suits }));
      it.receiveShadow = true;
      this.scene.add(it);
    }
  }

  /** The floor, the rug, and the cloth on all the tables. */
  private flat(): void {
    const flat = (m: THREE.Mesh) => (this.stage.large(this.stage.solid(m)).castShadow = false);
    flat(new THREE.Mesh(slab(plan, boxOf('floor')), made({ skin: OAK, parquet: 'herringbone' })));
    flat(new THREE.Mesh(slab(plan, boxOf('rug')), made({ map: rug(RUG.wide, RUG.deep, 'blue'), colour: '#e0d8ca' })));
    const small = made({ map: baize(), skin: { ...BAIZE, colour: '#ffffff' } });
    for (const tag of ['baize', 'pair']) flat(new THREE.Mesh(slab(plan, boxOf(tag)), small));
    const cloth = new THREE.ShapeGeometry(new THREE.Shape(oval(FIELD.r + 0.004).map(([x, y]) => new THREE.Vector2(x, y))));
    const uv = cloth.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / FIELD.x / 2 + 0.5, uv.getY(i) / FIELD.r / 2 + 0.5);
    flat(new THREE.Mesh(litBy(plan, boxOf('felt'), 'Y', 1, cloth.rotateX(-Math.PI / 2).translate(TABLE.x, TABLE.top, TABLE.z)), made({ map: felt(SPOTS, CARD.board), skin: { ...FELT, colour: '#ffffff' } })));
  }

  private lamps(): void {
    const { scene, stage, small, lamp } = this;
    const { r, y } = LAMP;
    lamp.position.set(TABLE.x, y, TABLE.z);
    const dome: [number, number][] = [[1, 0], [1, 0.05], [0.985, 0.075], [0.93, 0.2], [0.82, 0.33], [0.66, 0.44], [0.46, 0.52], [0.24, 0.565], [0.13, 0.58]].map(([a, b]) => [a! * r, b! * r]);
    lamp.add(stage.large(new THREE.Mesh(turned(dome, small ? 32 : 64), this.glass)));
    lamp.add(new THREE.Mesh(turned(dome.map(([a, b]): [number, number] => [a - 0.004, b - 0.004]), 32), this.inside));
    const parts = new Parts();
    const up = dome.at(-1)![1];
    parts.add(turned([[0.066, up - 0.012], [0.074, up], [0.05, up + 0.022], [0.026, up + 0.035], [0.03, up + 0.055], [0.012, up + 0.07], [0, up + 0.074]], 24), 'brass');
    // It hangs from two rods, so nobody has to look past one to see what time it is.
    const beam = ROOM.top - BEAM.deep - 0.024 - y;
    for (const s of [-1, 1]) {
      parts.add(moved(turned([[0.02, -0.02], [0.024, 0], [0.012, 0.016], [0.007, 0.03]], 14), [s * 0.215, r * 0.516, 0]), 'brass');
      parts.add(rod([s * 0.215, r * 0.516, 0], [s * 0.215, beam + LIFT, 0], 0.0065, 8), 'brass');
      parts.add(moved(turned([[0.009, -0.035], [0.04, -0.012], [0.044, 0]], 18), [s * 0.215, beam, 0]), 'brass');
    }
    parts.add(new THREE.TorusGeometry(r, 0.0075, 7, 56).rotateX(Math.PI / 2), 'brass');
    lamp.add(parts.mesh(made({ lit: probe('lamp') })));
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.5;
      const bulb = new THREE.Mesh(ball(0.036, 14, 10), this.bulbs);
      bulb.position.set(Math.cos(a) * 0.14, 0.09, Math.sin(a) * 0.14);
      lamp.add(bulb);
    }
    this.glow.table.add([0, 0.06, 0], 2.1);

    const shades = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.052, 0.092, 0.13, small ? 20 : 32, 1, true), this.linen, SCONCES.length);
    const m = new THREE.Matrix4();
    SCONCES.forEach(({ at: [x, high, z] }, i) => {
      shades.setMatrixAt(i, m.makeTranslation(x, high + 0.015, z));
      this.glow.walls.add([x, high, z], 0.85);
    });
    shades.frustumCulled = false;
    scene.add(stage.large(shades));
  }

  /** It is always the same time of night in here. Only the clock knows better. */
  light(light: Light, sun: Sun): void {
    const l = air.uLight.value;
    l[0]!.setRGB(3, 2.24, 1.28);
    l[1]!.setRGB(3.6, 2.45, 1.3);
    l[2]!.setRGB(2.1, 1.4, 0.7);
    l[3]!.setRGB(2.5, 1.62, 0.84);
    l[4]!.setRGB(2.1, 1.36, 0.62);
    l[5]!.setRGB(2.1, 1.36, 0.66);
    this.glass.emissive.setRGB(0.6, 0.52, 0.42);
    this.inside.emissive.setRGB(1.9, 1.36, 0.72);
    this.linen.emissive.setRGB(1.35, 0.88, 0.42);
    this.bulbs.color.setRGB(3.2, 2.4, 1.3);
    this.glow.table.colour.setRGB(0.24, 0.155, 0.06);
    this.glow.walls.colour.setRGB(0.24, 0.14, 0.055);
    this.reading.light([1.9, 1.5, 0.8]);
    this.stage.shine(light, sun);
  }
}
