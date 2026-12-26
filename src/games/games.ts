import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { frosted, Glow } from '../casa/glow';
import type { Light } from '../casa/light';
import { Parts } from '../casa/parts';
import type { Side } from '../casa/plan';
import type { Stand } from '../casa/pose';
import { Shaft } from '../casa/shaft';
import { ball, rod, turned } from '../casa/shapes';
import { carved, decal, litBy, shell, slab, together } from '../casa/shell';
import type { Skin } from '../casa/skins';
import { Stage } from '../casa/stage';
import { around, View } from '../casa/view';
import type { Sun } from '../lib/sun';
import { linen, lit, marker, poster, rug, spines, tiles, wallpaper } from './patterns';
import { BOOKS, CLOCK, FLOOR_LAMP, GLOBES, knobs, LAMP, OAK, OPENINGS, plan, ROOM, RUG, TABLE, WINDOW, WINDOWS, X } from './plan';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = -10.2;
export const stand: Stand = { x: X, eye: 2.0, z: BACK, up: 0.3, down: 0.36, far: BACK - ROOM.north, half: 5, least: 1.9 };

/** The green glass over a billiard table. */
const GLASS: Skin = { colour: '#17402b', grain: 'mottled', depth: 0.05, gloss: 0.8 };
/** Everything in the shell that has a picture on it. */
const APART = ['floor', 'rug', 'north', 'south', 'west', 'east', 'tiles', 'print 0', 'marker'];

/** The games room, before anybody plays. */
export class Games {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, ROOM.north]);
  /** The lamp over the billiard table. It goes up when somebody wants to play. */
  readonly lamp = new THREE.Group();
  private view = new View([X, 2.2, WINDOWS[1]], around(9));
  private shafts = WINDOWS.map((z) => new Shaft({ at: [ROOM.west, (WINDOW.sill + WINDOW.top) / 2, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, until: ROOM.east }));
  private globes = made({ colour: '#efe6d2', map: frosted(), mapped: 'glow', lit: probe('globe') });
  private glass = made({ skin: GLASS, map: lit(), mapped: 'glow', lit: probe('lamp') });
  /** The same from below, where it is white. */
  private white = made({ colour: '#e9e2d0', map: lit(), mapped: 'glow', lit: probe('lamp'), more: { side: THREE.BackSide } });
  private linen = made({ colour: '#d9c090', map: linen(), mapped: 'glow', lit: probe('shade'), more: { side: THREE.DoubleSide } });
  private bulbs = new Bright();
  private glow: Record<'globes' | 'lamps', Glow>;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 1.9, -15.4], small, warmth: [1, 0.72, 0.46] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    const solid = <T extends THREE.Object3D>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Object3D>(m: T): T => stage.large(m);
    this.glow = { globes: new Glow(scene), lamps: new Glow(this.lamp) };

    large(solid(stage.shaped(made(), () => shell(plan, (tag) => !APART.includes(tag ?? '')))));
    large(solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan))));
    this.walls();
    this.floor();
    this.paper();
    this.lamps();
    this.handles();
    scene.add(large(this.view.mesh), ...this.shafts.map((s) => s.mesh), this.clock.group, this.lamp);
  }

  /** Green paper, with holes in it for the windows. */
  private walls(): void {
    const { west, east, north, south, top } = ROOM;
    const sheet = (from: number, to: number) => new THREE.Shape([[from, 0], [to, 0], [to, top], [from, top]].map(([x, y]) => new THREE.Vector2(x, y)));
    const paper = made({ map: wallpaper() });
    const add = (tag: string, side: Side, g: THREE.BufferGeometry) => this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf(tag), side, 1, g), paper)));
    const long = sheet(-south, -north);
    const { half, sill, top: high } = WINDOW;
    for (const z of WINDOWS) long.holes.push(new THREE.Path([[-z - half, sill], [-z - half, high], [-z + half, high], [-z + half, sill]].map(([x, y]) => new THREE.Vector2(x, y))));
    add('west', 'X', new THREE.ShapeGeometry(long).rotateY(Math.PI / 2).translate(west, 0, 0));
    add('east', 'x', new THREE.ShapeGeometry(sheet(north, south)).rotateY(-Math.PI / 2).translate(east, 0, 0));
    add('north', 'Z', new THREE.ShapeGeometry(sheet(west, east)).translate(0, 0, north));
    add('south', 'z', new THREE.ShapeGeometry(sheet(-east, -west)).rotateY(Math.PI).translate(0, 0, south));
  }

  private floor(): void {
    const flat = (m: THREE.Mesh) => (this.stage.large(this.stage.solid(m)).castShadow = false);
    flat(new THREE.Mesh(slab(plan, boxOf('floor')), made({ skin: OAK, parquet: 'herringbone' })));
    flat(new THREE.Mesh(slab(plan, boxOf('rug')), made({ map: rug(RUG.wide, RUG.deep), colour: '#e2dccd' })));
  }

  /** What hangs on the wall in the north. */
  private paper(): void {
    for (const [tag, map] of [['tiles', tiles()], ['print 0', poster()], ['marker', marker()]] as const) {
      const it = new THREE.Mesh(decal(plan, boxOf(tag), 'Z', [0, 0, 1, 1], 0.0006), made({ map, ...(tag === 'tiles' && { skin: { colour: '#ffffff', grain: 'mottled', depth: 0.05, gloss: 0.6 } }) }));
      it.receiveShadow = true;
      this.scene.add(it);
    }
    // The backs of the four books share a sheet, and each of them gets a quarter of it.
    const backs = Object.keys(BOOKS.colours).map((id, i, all) => {
      const g = decal(plan, boxOf(`book ${id}`), 'Z', [0, 0, 1, 1], 0.0006);
      const uv = g.attributes.uv!;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / all.length);
      return g;
    });
    this.scene.add(new THREE.Mesh(together(backs, [['position', 3], ['normal', 3], ['uv', 2], ['sheet', 2], ['cave', 1]]), made({ map: spines() })));
  }

  private lamps(): void {
    const { scene, stage, small, lamp } = this;
    const m = new THREE.Matrix4();
    const globes = new THREE.InstancedMesh(ball(1, small ? 20 : 32, small ? 14 : 22), this.globes, GLOBES.length);
    GLOBES.forEach(({ at: [x, y, z], r }, i) => {
      globes.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, z));
      this.glow.globes.add([x, y, z], r * 9);
    });
    globes.frustumCulled = false;
    scene.add(stage.large(globes));

    // Three cones of green glass on a brass tube, and two chains up to the ceiling.
    const { r, apart, y } = LAMP;
    lamp.position.set(TABLE.x, y, TABLE.z);
    const parts = new Parts();
    parts.add(rod([-apart - 0.12, 0.2, 0], [apart + 0.12, 0.2, 0], 0.014, 12), 'brass', 0);
    for (const s of [-1, 1]) {
      parts.add(ball(0.024, 12, 9).translate(s * (apart + 0.13), 0.2, 0), 'brass');
      parts.add(rod([s * apart * 0.55, 0.2, 0], [s * apart * 0.55, ROOM.top - y, 0], 0.0055, 7), 'brass');
      parts.add(ball(0.02, 12, 9).translate(s * apart * 0.55, 0.2, 0), 'brass');
    }
    for (const k of [-1, 0, 1]) parts.add(turned([[0.05, 0.118], [0.052, 0.132], [0.026, 0.146], [0.018, 0.17], [0.016, 0.2]], 20).translate(k * apart, 0, 0), 'brass');
    const brass = parts.mesh(made({ lit: probe('lamp') }));
    const cone = (R: number, up: number) => {
      const g = new THREE.CylinderGeometry(0.046, R, 0.15, small ? 28 : 44, 3, true).translate(0, 0.045 + up, 0);
      return g;
    };
    const many = (g: THREE.BufferGeometry, material: THREE.Material) => {
      const it = new THREE.InstancedMesh(g, material, 3);
      [-1, 0, 1].forEach((k, i) => it.setMatrixAt(i, m.makeTranslation(k * apart, 0, 0)));
      it.frustumCulled = false;
      lamp.add(it);
    };
    many(cone(r, 0), this.glass);
    many(cone(r - 0.004, -0.003), this.white);
    many(ball(0.034, 14, 10).translate(0, 0.03, 0), this.bulbs);
    lamp.add(brass);
    for (const k of [-1, 0, 1]) this.glow.lamps.add([k * apart, 0.0, 0], 0.9);

    const { x, z, y: high } = FLOOR_LAMP;
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.25, 40, 1, true), this.linen);
    shade.position.set(x, high + 0.075, z);
    scene.add(shade);
    stage.solid(shade);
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

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps, night } = light;
    // The sky is brightest around the sun, so the west gets more of it in the evening.
    const lean = -Math.sin(sun.from) * Math.min(1, Math.max(0, Math.sin(sun.height) * 3 + 0.2)) * 0.34;
    const l = air.uLight.value;
    const on = Math.min(1, (Math.max(...lamps) / 2.6) * 1.2);
    // So much green and so much wood swallow most of what comes in. By day there is more of it, and the globes can take a rest.
    const day = 1 - on;
    l[0]!.setRGB(sky[0] * 1.0, sky[1] * 0.97, sky[2] * 0.95).multiplyScalar((1 + lean) * (1 + 0.7 * day));
    l[1]!.setRGB(sky[0] * 1.0, sky[1] * 0.93, sky[2] * 0.84).multiplyScalar((1 + lean) * (1 + 0.9 * day));
    l[2]!.setRGB(lamps[0] * 1.06, lamps[1] * 1.08, lamps[2] * 1.1).multiplyScalar(1 - 0.5 * day);
    l[3]!.setRGB(lamps[0] * 0.95, lamps[1] * 0.88, lamps[2] * 0.76).multiplyScalar(1 - 0.5 * day);
    // Nobody can play in the dark, so these are always on.
    const table = 0.55 + 0.45 * on;
    l[4]!.setRGB(2.2 * table, 1.62 * table, 0.92 * table);
    l[5]!.setRGB(1.95 * table, 1.36 * table, 0.68 * table);
    this.globes.emissive.setRGB(1.5, 1.12, 0.68).multiplyScalar(on ** 1.6 * 1.25);
    this.glass.emissive.setRGB(0.05, 0.3, 0.1).multiplyScalar(table);
    this.white.emissive.setRGB(2.2, 1.66, 0.92).multiplyScalar(table);
    this.linen.emissive.setRGB(1.35, 0.86, 0.4).multiplyScalar(table);
    this.bulbs.color.setRGB(3, 2.3, 1.3).multiplyScalar(table);
    this.glow.globes.colour.setRGB(0.4, 0.27, 0.13).multiplyScalar(on ** 2 * (0.3 + 0.7 * night));
    this.glow.lamps.colour.setRGB(0.24, 0.17, 0.08).multiplyScalar(0.25 + 0.75 * on ** 2 * night);
    this.view.light(light, sun);
    this.stage.shine(light, sun);
    for (const s of this.shafts) s.set(this.stage.to, light.sun);
  }
}
