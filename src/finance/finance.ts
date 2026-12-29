import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { frosted, Glow } from '../casa/glow';
import type { Light } from '../casa/light';
import type { Side } from '../casa/plan';
import type { Stand } from '../casa/pose';
import { Shaft } from '../casa/shaft';
import { ball, rod, sawn, turned } from '../casa/shapes';
import { carved, decal, dress, litBy, shell } from '../casa/shell';
import type { Skin } from '../casa/skins';
import { Stage } from '../casa/stage';
import { around, View } from '../casa/view';
import type { Sun } from '../lib/sun';
import { Board } from './board';
import { Cities } from './cities';
import { many, stud } from './many';
import { certificate, chequered, engraving, leather, numbers, pages, shaded } from './patterns';
import { BARS, CLOCK, DESK_LAMPS, DOORLETS, FACE, GILT, GLOBES, knobs, LEATHER, MARBLE, MOVES, OPENINGS, PAPERS, PICTURES, plan, ROOM, SAFES, STONE, STUDS, VAULT, WINDOW, WINDOWS, X } from './plan';
import { air, made, probe } from './stuff';
import { Vault } from './vault';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = -10.2;
export const stand: Stand = { x: X, eye: 2.1, z: BACK, up: 0.3, down: 0.36, far: BACK - ROOM.north, half: 5, least: FACE.half + 0.18 };

/** The green glass of a lamp for late hours. */
const GLASS: Skin = { colour: '#17402b', grain: 'mottled', depth: 0.05, gloss: 0.8 };

/** Everything in the shell that has a picture on it, or a round hole in it. */
const APART = ['around the vault', 'floor', 'north', 'south', 'west', 'east', ...PICTURES.map((_, i) => `picture ${i}`), ...PAPERS.map((_, i) => `paper ${i}`)];

/** The finance room, before anybody asks for a price. */
export class Finance {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, ROOM.north]);
  readonly board: Board;
  readonly cities: Cities;
  readonly vault: Vault;
  private view = new View([X, 2.55, WINDOWS[1]], around(9));
  private shafts = WINDOWS.map((z) => new Shaft({ at: [ROOM.east, (WINDOW.sill + WINDOW.top) / 2, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, until: ROOM.west }));
  private globes = made({ colour: '#efe6d2', map: frosted(), mapped: 'glow', lit: probe('globe') });
  private glass = made({ skin: GLASS, map: shaded(), mapped: 'glow', lit: probe('glass'), more: { side: THREE.DoubleSide } });
  private bars = new Bright();
  private glow: Record<'globes' | 'desks', Glow>;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 2.0, WINDOWS[1]], small, warmth: [1, 0.76, 0.52] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    const solid = <T extends THREE.Object3D>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Object3D>(m: T): T => stage.large(m);
    this.glow = { globes: new Glow(scene), desks: new Glow(scene) };

    large(solid(stage.shaped(made(), () => shell(plan, (tag) => !APART.includes(tag ?? '')))));
    large(solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan, (tag) => tag !== MOVES.door && tag !== MOVES.wheel))));
    this.walls();
    this.floor();
    this.paper();
    this.lamps();
    this.brass();
    this.board = new Board(stage);
    this.cities = new Cities(stage);
    this.vault = new Vault(stage);
    scene.add(large(this.view.mesh), ...this.shafts.map((s) => s.mesh), this.clock.group);
  }

  /** Gilded leather, with holes in it for the windows and for the vault. */
  private walls(): void {
    const { west, east, north, south, top } = ROOM;
    const sheet = (from: number, to: number) => new THREE.Shape([[from, 0], [to, 0], [to, top], [from, top]].map(([x, y]) => new THREE.Vector2(x, y)));
    const hide = made({ map: leather(), skin: LEATHER, colour: '#ffffff' });
    const add = (tag: string, side: Side, g: THREE.BufferGeometry) => this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf(tag), side, 1, g), hide)));
    const long = sheet(north, south);
    const { half, sill, spring } = WINDOW;
    for (const z of WINDOWS) long.holes.push(new THREE.Path().moveTo(z - half, sill).lineTo(z + half, sill).lineTo(z + half, spring).absarc(z, spring, half, 0, Math.PI, false).lineTo(z - half, sill) as THREE.Path);
    add('west', 'X', new THREE.ShapeGeometry(sheet(-south, -north)).rotateY(Math.PI / 2).translate(west, 0, 0));
    add('east', 'x', new THREE.ShapeGeometry(long, 20).rotateY(-Math.PI / 2).translate(east, 0, 0));
    /** A way into the vault, through the leather and through the stone in front of it. */
    const holed = (it: THREE.Shape) => (it.holes.push(new THREE.Path().absarc(VAULT.x, VAULT.y, VAULT.hole, 0, Math.PI * 2, true) as THREE.Path), new THREE.ShapeGeometry(it, 48));
    add('north', 'Z', holed(sheet(west, east)).translate(0, 0, north));
    const slab = boxOf('around the vault');
    const { at, size } = plan.boxes[slab]!;
    const [left, right] = [at[0] - size[0] / 2, at[0] + size[0] / 2];
    const plate = new THREE.Shape([[left, 0], [right, 0], [right, size[1]], [left, size[1]]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, slab, 'Z', 1, holed(plate).translate(0, 0, at[2] + size[2] / 2)), made())));
    add('south', 'z', new THREE.ShapeGeometry(sheet(-east, -west)).rotateY(Math.PI).translate(0, 0, south));
  }

  /** Two kinds of stone, and around them a dark one with a line of brass in it. */
  private floor(): void {
    const { west, east, north, south } = ROOM;
    const i = boxOf('floor');
    const flat = (from: [number, number], to: [number, number], y: number) =>
      litBy(plan, i, 'Y', 1, new THREE.PlaneGeometry(to[0] - from[0], to[1] - from[1]).rotateX(-Math.PI / 2).translate((from[0] + to[0]) / 2, y, (from[1] + to[1]) / 2));
    const add = (g: THREE.BufferGeometry, material: THREE.Material) => (this.stage.large(this.stage.solid(new THREE.Mesh(g, material))).castShadow = false);
    const field = flat([west - 0.2, north - 0.2], [east + 0.5, south + 0.4], 0);
    // The pattern begins in the middle of the room.
    const [p, uv] = [field.attributes.position!, field.attributes.uv!];
    for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) - X, -(p.getZ(k) - (north + south) / 2));
    add(field, made({ map: chequered(), skin: MARBLE, colour: '#ffffff' }));
    const edge = (from: number, to: number, y: number, skin: Skin) => {
      const strips = [
        flat([west, north + from], [east, north + to], y), flat([west, south - to], [east, south - from], y),
        flat([west + from, north + to], [west + to, south - to], y), flat([east - to, north + to], [east - from, south - to], y),
      ];
      for (const g of strips) add(dress(g, skin, 0), made());
    };
    edge(0, 0.52, 0.0012, STONE);
    edge(0.44, 0.456, 0.002, GILT);
  }

  private paper(): void {
    const put = (i: number, side: Side, map: THREE.Texture, upside = false) => {
      const g = decal(plan, i, side, [0, 0, 1, 1], 0.0006);
      if (upside) for (let k = 0; k < 4; k++) g.attributes.uv!.setY(k, 1 - g.attributes.uv!.getY(k));
      const it = new THREE.Mesh(g, made({ map }));
      it.receiveShadow = true;
      this.scene.add(it);
    };
    PICTURES.forEach((_, i) => put(boxOf(`picture ${i}`), 'X', engraving(i)));
    PAPERS.forEach((_, i) => put(boxOf(`paper ${i}`), 'Z', certificate(i as 0 | 1)));
    plan.boxes.flatMap((b, i) => (b.tag === 'ledger' ? [i] : [])).forEach((i, page) => put(i, 'Y', pages(page as 0 | 1)));
  }

  private lamps(): void {
    const { scene, stage, small } = this;
    const m = new THREE.Matrix4();
    const globes = new THREE.InstancedMesh(ball(1, small ? 20 : 32, small ? 14 : 22), this.globes, GLOBES.length);
    GLOBES.forEach(({ at: [x, y, z], r }, i) => {
      globes.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, z));
      this.glow.globes.add([x, y, z], r * 9);
    });
    globes.frustumCulled = false;
    scene.add(stage.large(globes));
    // Half a tube of green glass, closed at both ends.
    const half: [number, number][] = Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * 0.066, Math.sin((i / 12) * Math.PI) * 0.058]);
    const thin = half.map(([x, y]): [number, number] => [x * 0.95, y * 0.93]).reverse();
    const shade = sawn([...half, ...thin], 0.27).rotateY(Math.PI / 2);
    // How high something is on the glass is how far away it is from the bulb.
    const p = shade.attributes.position!;
    shade.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [0.5, Math.max(0.02, p.getY(i) / 0.06) * 0.96]).flat(), 2));
    const shades = new THREE.InstancedMesh(shade, this.glass, DESK_LAMPS.length);
    DESK_LAMPS.forEach(({ at: [x, y, z], turn }, i) => {
      shades.setMatrixAt(i, m.makeRotationY(turn).setPosition(x, y - 0.012, z));
      this.glow.desks.add([x, y - 0.01, z], 0.42);
    });
    shades.frustumCulled = false;
    stage.solid(shades);
    const brass = made({ skin: 'brass', lit: probe('bar') });
    for (const { from, long } of BARS) {
      const tube = rod([0, 0, 0], [long, 0, 0], 0.017, 20);
      const light = rod([0.015, -0.01, -0.006], [long - 0.015, -0.01, -0.006], 0.0105, 8);
      for (const [g, material] of [[tube, brass], [light, this.bars]] as const) {
        const it = new THREE.Mesh(g, material);
        it.position.set(...from);
        scene.add(it);
      }
    }
  }

  /** Knobs on doors, heads of bolts, and all the small doors of the boxes. */
  private brass(): void {
    const { stage } = this;
    const knob = turned([[0.006, 0], [0.005, 0.008], [0.012, 0.014], [0.0135, 0.02], [0.009, 0.026], [0, 0.0275]], 12).rotateX(Math.PI / 2);
    stage.solid(many(knob, made({ skin: 'brass', lit: 'copy' }), knobs));
    stage.solid(many(stud(), made({ skin: 'steel', lit: 'copy' }), STUDS));
    const { low, high, half, across, up } = SAFES;
    const [w, h] = [(half * 2) / across / 2 - 0.004, (high - low) / up / 2 - 0.004];
    stage.solid(many(sawn([[-w, -h], [w, -h], [w, h], [-w, h]], 0.022, 0.006).translate(0, 0, 0.011), made({ skin: { colour: '#9d9184', grain: 'mottled', depth: 0.12, gloss: 0.62, metal: true }, lit: 'copy' }), DOORLETS));
    const tiles = new Float32Array(DOORLETS.length * 4);
    DOORLETS.forEach((_, i) => tiles.set([(i % across) / across, 1 - (Math.floor(i / across) + 1) / up, 1 / across, 1 / up], i * 4));
    stage.solid(many(new THREE.PlaneGeometry(0.105, 0.07).translate(0, 0.004, 0.0226), made({ map: numbers(across, up), tiles: true, lit: 'copy' }), DOORLETS, tiles));
  }

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps, night } = light;
    // The sky is brightest around the sun, so the east gets more of it in the morning.
    const lean = Math.sin(sun.from) * Math.min(1, Math.max(0, Math.sin(sun.height) * 3 + 0.2)) * 0.34;
    const l = air.uLight.value;
    l[0]!.setRGB(sky[0] * 1.0, sky[1] * 0.96, sky[2] * 0.91).multiplyScalar(1 + lean);
    l[1]!.setRGB(sky[0] * 1.0, sky[1] * 0.88, sky[2] * 0.73).multiplyScalar(1 + lean);
    l[2]!.setRGB(lamps[0] * 1.06, lamps[1] * 1.1, lamps[2] * 1.14);
    l[3]!.setRGB(lamps[0] * 0.94, lamps[1] * 0.87, lamps[2] * 0.78);
    const on = Math.min(1, (Math.max(...lamps) / 2.6) * 1.2);
    // Nobody ever turns these off.
    const desk = 0.5 + 0.5 * on;
    l[4]!.setRGB(2.3 * desk, 1.62 * desk, 0.86 * desk);
    l[5]!.setRGB(2.0 * desk, 1.32 * desk, 0.66 * desk);
    this.globes.emissive.setRGB(1.5, 1.12, 0.68).multiplyScalar(on ** 1.6 * 1.25);
    this.glass.emissive.setRGB(0.1, 0.42, 0.17).multiplyScalar(0.55 + 0.6 * on);
    this.bars.color.setRGB(2.4, 1.72, 0.94).multiplyScalar(0.3 + 0.7 * on);
    this.glow.globes.colour.setRGB(0.4, 0.27, 0.13).multiplyScalar(on ** 2 * (0.3 + 0.7 * night));
    this.glow.desks.colour.setRGB(0.1, 0.17, 0.07).multiplyScalar(0.2 + 0.8 * on ** 2 * night);
    this.cities.light(night);
    this.view.light(light, sun);
    this.stage.shine(light, sun);
    for (const s of this.shafts) s.set(this.stage.to, light.sun);
  }
}
