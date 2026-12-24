import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { frosted, Glow } from '../casa/glow';
import type { Light } from '../casa/light';
import type { Side } from '../casa/plan';
import type { Stand } from '../casa/pose';
import { Shaft } from '../casa/shaft';
import { ball, turned } from '../casa/shapes';
import { carved, dress, litBy, shell, slab } from '../casa/shell';
import type { Skin } from '../casa/skins';
import { Stage } from '../casa/stage';
import type { Sun } from '../lib/sun';
import { spot } from './ground';
import { inlaid, plates, tileOf } from './patterns';
import { CLOCK, DOME, EBONY, GILT, GLOBES, HOLE, LAMP, MERIDIAN, MIDDLE, OAK, OPENINGS, plan, PLATES, ROCKETS, ROOM, SIGNS, STAR, STUDS, TABLE, X } from './plan';
import { Dome } from './sky/dome';
import { under } from './sky/heaven';
import { Around } from './things/around';
import { Countdown } from './things/countdown';
import { Earth } from './things/earth';
import { Machine } from './things/machine';
import { Orrery } from './things/orrery';
import { Paper } from './things/paper';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = -9.9;
export const stand: Stand = { x: X, eye: 2.25, z: BACK, up: 0.62, down: 0.52, far: BACK - ROOM.north, half: 5.4, least: 2.2 };

const STONE: Skin = { colour: '#a8977c', grain: 'mottled', depth: 0.22, gloss: 0.34 };
const GLASS: Skin = { colour: '#17402b', grain: 'mottled', depth: 0.05, gloss: 0.8 };

/** The planetarium, before anybody asks what is up there. */
export class Planetarium {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, CLOCK.z]);
  readonly dome: Dome;
  readonly machine: Machine;
  readonly earth: Earth;
  readonly orrery: Orrery;
  readonly countdown: Countdown;
  readonly around: Around;
  readonly paper = new Paper();
  /** The lamps go down when somebody looks at the sky: 1 is all of the light, and 0 is none of it. */
  private bright = 1;
  private shaft = new Shaft({ at: [HOLE.x, HOLE.y, HOLE.z], wide: HOLE.r * 1.7, high: HOLE.r * 1.7 });
  private globes = made({ colour: '#efe6d2', map: frosted(), mapped: 'glow', lit: probe('column') });
  private shade = made({ skin: GLASS, lit: probe('lamp'), more: { side: THREE.DoubleSide } });
  private bulb = new Bright();
  private glow: Record<'globes' | 'lamp', Glow>;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [MIDDLE.x, 2.2, MIDDLE.z + 1.6], small, warmth: [1, 0.76, 0.52] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    const solid = <T extends THREE.Object3D>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Object3D>(m: T): T => stage.large(m);
    this.glow = { globes: new Glow(scene), lamp: new Glow(scene) };

    large(solid(stage.shaped(made(), () => shell(plan, (tag) => tag !== 'floor' && tag !== 'table'))));
    large(solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan))));
    this.dome = new Dome(small);
    large(this.dome.shell);
    this.floor();
    this.table();
    this.brass();
    this.lamps();
    this.machine = new Machine(small);
    this.earth = new Earth(small);
    this.orrery = new Orrery(small);
    this.countdown = new Countdown(stage);
    this.around = new Around(small);
    // Whatever goes around the earth turns with it.
    this.earth.ball.add(this.around.group);
    scene.add(this.dome.group, this.shaft.mesh, this.clock.group, this.machine.group, this.earth.group, this.orrery.group, this.paper.mesh);
  }

  /** Oak, a star around the machine, and the line the sun walks along in the course of a year. */
  private floor(): void {
    const { stage } = this;
    const i = boxOf('floor');
    const lay = (g: THREE.BufferGeometry, material: THREE.Material) => {
      const it = stage.large(stage.solid(new THREE.Mesh(g, material)));
      it.castShadow = false;
      return it;
    };
    lay(slab(plan, i), made({ skin: OAK, parquet: 'herringbone' }));

    const flat = (shape: THREE.BufferGeometry, y: number, skin: Skin) => lay(dress(litBy(plan, i, 'Y', 1, shape.rotateX(-Math.PI / 2).translate(MIDDLE.x, y, MIDDLE.z)), skin, 0), made());
    const { points, inner, outer, ring: [from, to] } = STAR;
    flat(new THREE.RingGeometry(inner - 0.12, to, 96, 6), 0.0012, EBONY);
    flat(new THREE.RingGeometry(from, from + 0.012, 96, 1), 0.0022, GILT);
    flat(new THREE.RingGeometry(to - 0.012, to, 96, 1), 0.0022, GILT);
    // Every point of the star is light on one side and dark on the other.
    for (const half of [0, 1]) {
      const p: number[] = [];
      const index: number[] = [];
      for (let k = 0; k < points; k++) {
        const long = k % 4 === 0 ? outer : k % 2 === 0 ? outer * 0.9 : outer * 0.78;
        const step = (Math.PI * 2) / points;
        const on = (a: number, r: number) => p.push(Math.sin(a) * r, Math.cos(a) * r, 0);
        const first = p.length / 3;
        on(k * step, long);
        on(k * step, 0.3);
        on((k + (half ? 0.5 : -0.5)) * step, inner * 0.98);
        index.push(first, ...(half ? [first + 1, first + 2] : [first + 2, first + 1]));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, k) => (k % 3 === 2 ? 1 : 0)), 3));
      g.setIndex(index);
      const it = flat(g, 0.0024, half ? { colour: '#a07c4d', grain: 'straight', depth: 0.4, gloss: 0.6 } : { colour: '#5b3d27', grain: 'straight', depth: 0.4, gloss: 0.6 });
      (it.material as ReturnType<typeof made>).side = THREE.DoubleSide;
    }

    const { x, from: summer, to: winter, marks } = MERIDIAN;
    const strip = (a: number, b: number, c: number, d: number, y: number, skin: Skin) =>
      lay(dress(litBy(plan, i, 'Y', 1, new THREE.PlaneGeometry(b - a, Math.abs(d - c), 1, 24).rotateX(-Math.PI / 2).translate((a + b) / 2, y, (c + d) / 2)), skin, 2), made());
    strip(x - 0.098, x + 0.098, winter - 0.2, summer + 0.2, 0.0012, EBONY);
    strip(x - 0.086, x + 0.086, winter - 0.19, summer + 0.19, 0.002, STONE);
    strip(x - 0.0035, x + 0.0035, winter, summer, 0.003, GILT);
    for (const { z } of marks) strip(x - 0.05, x + 0.05, z - 0.003, z + 0.003, 0.0032, GILT);
    // The names lie next to it, on the oak.
    const long = summer - winter + 0.4;
    const [W, H] = [512, 4096];
    const y = (z: number) => ((z - (winter - 0.2)) / long) * H;
    const words = marks.flatMap(({ z, up, down }) => [{ text: up, x: 236, y: y(z), align: 'right' as const }, ...(down ? [{ text: down, x: 276, y: y(z), align: 'left' as const }] : [])]);
    const names = litBy(plan, i, 'Y', 1, new THREE.PlaneGeometry(1.2, long).rotateX(-Math.PI / 2).translate(x, 0.0026, (summer + winter) / 2));
    lay(names, made({ map: inlaid(words.map((w) => ({ ...w, x: w.align === 'right' ? 256 - 46 : 256 + 46 })), W, H, 36), more: { transparent: true, depthWrite: false } })).receiveShadow = false;
  }

  /** Dark blue enamel, with a ring of brass for every so many steps out from the middle. */
  private table(): void {
    const { stage } = this;
    const i = boxOf('table');
    const { x, z, top, r } = TABLE;
    const lay = (g: THREE.BufferGeometry, y: number, skin?: Skin) => {
      const it = litBy(plan, i, 'Y', 1, g.rotateX(-Math.PI / 2).translate(x, top + y, z));
      return stage.solid(new THREE.Mesh(skin ? dress(it, skin, 0) : it, made()));
    };
    lay(new THREE.RingGeometry(0.0001, r + 0.004, 72, 10), 0);
    for (const k of [0.25, 0.5, 0.75, 1]) lay(new THREE.RingGeometry((r - 0.05) * k - 0.0014, (r - 0.05) * k + 0.0014, 96, 1), 0.0008, GILT);
    for (let k = 0; k < 12; k++) lay(new THREE.PlaneGeometry(0.0016, k % 3 ? 0.035 : (r - 0.05) * 2 / 2, 1, k % 3 ? 1 : 8).translate(0, k % 3 ? r - 0.05 - 0.0175 : (r - 0.05) / 2, 0).rotateZ((k * Math.PI) / 6), 0.0009, GILT);
  }

  /** Studs for the stars on the walls, and the plates below them. */
  private brass(): void {
    const { stage } = this;
    const m = new THREE.Matrix4();
    const many = (shape: THREE.BufferGeometry, material: THREE.Material, all: { at: readonly [number, number, number]; turn: number; spot: number; r?: number }[], tiles?: Float32Array) => {
      shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(all.map((k) => k.spot)), 1));
      if (tiles) shape.setAttribute('tile', new THREE.InstancedBufferAttribute(tiles, 4));
      const it = new THREE.InstancedMesh(shape, material, all.length);
      const size = new THREE.Vector3();
      all.forEach(({ at: [x, y, z], turn, r = 1 }, i) => it.setMatrixAt(i, m.makeRotationY(turn).scale(size.set(r, r, r)).setPosition(x, y, z)));
      it.frustumCulled = false;
      stage.solid(it);
    };
    many(turned([[1, 0], [0.92, 0.34], [0.66, 0.6], [0.3, 0.74], [0, 0.78]], this.small ? 8 : 12).rotateX(Math.PI / 2), made({ skin: 'brass', lit: 'copy' }), STUDS);
    const [across, down] = [4, 3];
    const tiles = new Float32Array(PLATES.length * 4);
    PLATES.forEach((_, i) => tiles.set(tileOf(i, across, down), i * 4));
    many(new THREE.PlaneGeometry(0.4, 0.075), made({ map: plates(SIGNS.map(({ name }) => ({ Scorpius: 'Scorpio', Capricornus: 'Capricorn' })[name] ?? name), across, down), tiles: true, lit: 'copy' }), PLATES, tiles);
  }

  private lamps(): void {
    const { scene, stage, small } = this;
    const m = new THREE.Matrix4();
    const globes = new THREE.InstancedMesh(ball(1, small ? 18 : 28, small ? 12 : 20), this.globes, GLOBES.length);
    GLOBES.forEach(({ at: [x, y, z], r }, i) => {
      globes.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, z));
      this.glow.globes.add([x, y, z], r * 8);
    });
    globes.frustumCulled = false;
    scene.add(stage.large(globes));

    const { at: [x, y, z], turn } = LAMP;
    const hood = turned([[0.082, -0.02], [0.084, 0], [0.07, 0.034], [0.04, 0.056], [0.014, 0.064]], 28);
    const both = new THREE.Mesh(hood, this.shade);
    const light = new THREE.Mesh(ball(0.024, 14, 10), this.bulb);
    for (const it of [both, light]) {
      it.position.set(x, y, z);
      it.rotation.y = turn;
    }
    stage.solid(both);
    scene.add(light);
    this.glow.lamp.add([x, y - 0.01, z], 0.4);
  }

  private now = 0;
  /** What somebody wants to see on the dome instead of the sky as it is: at what time, and how it is turned. */
  private other: { at: number; turned: number } | null = null;
  /** Shows the sky at some other time, or as it is. True when something has changed. */
  look(at: number | null, turned = at): boolean {
    this.other = at === null ? null : { at, turned: turned! };
    return this.sky();
  }
  private sky(): boolean {
    const { dome, machine, other, now } = this;
    if (!dome.set(other?.at ?? now, spot(), other?.turned)) return false;
    // The machine turns with it.
    machine.set(Math.atan2(dome.turn[0]!, dome.turn[3]!));
    return true;
  }

  /** Sets the time of day. In here, that only changes the sky, and the sun that comes in through one small hole. */
  light(light: Light, sun: Sun, now: number): void {
    this.now = now;
    this.sky();
    // The sun shines on one half of the earth.
    this.earth.night(under(now));
    this.orrery.set(now);
    this.around.set(now);
    this.stage.shine(light, sun);
    this.shaft.set(this.stage.to, light.sun);
    this.dim(this.bright);
  }

  /** Turns the lamps down, from 1 to 0. */
  dim(bright = this.bright): void {
    this.bright = bright;
    const l = air.uLight.value;
    const b = bright ** 1.5;
    // The dome gives a bit of its own light. What the lamps send up there comes back.
    l[0]!.setRGB(0.16, 0.2, 0.32).multiplyScalar(0.4 + 0.6 * b);
    l[1]!.setRGB(2.9, 2.2, 1.42).multiplyScalar(0.03 + 0.97 * b);
    l[2]!.setRGB(2.9, 2.05, 1.26).multiplyScalar(0.03 + 0.97 * b);
    l[3]!.setRGB(2.5, 1.85, 1.1).multiplyScalar(0.05 + 0.95 * b);
    l[4]!.setRGB(2.5, 1.98, 1.36).multiplyScalar(0.05 + 0.95 * b);
    // The lamp in the sun on the table. The sun is not always there.
    l[5]!.setRGB(2.4, 1.5, 0.62).multiplyScalar(this.orrery.sunny ? 0.1 + 0.9 * b : 0.03);
    this.globes.emissive.setRGB(1.7, 1.2, 0.66).multiplyScalar(0.05 + 0.95 * b);
    this.shade.emissive.setRGB(0.02, 0.1, 0.04).multiplyScalar(b);
    this.bulb.color.setRGB(2.6, 1.9, 1.1).multiplyScalar(0.08 + 0.92 * b);
    this.glow.globes.colour.setRGB(0.36, 0.24, 0.11).multiplyScalar(b);
    this.glow.lamp.colour.setRGB(0.2, 0.15, 0.07).multiplyScalar(b);
    this.orrery.light(b);
    this.dome.lamps = b;
    this.stage.stir();
  }
}
