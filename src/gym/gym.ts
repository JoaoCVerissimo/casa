import * as THREE from 'three';
import { Clock } from '../casa/clock';
import { Door } from '../casa/door';
import { Glow } from '../casa/glow';
import { CUT } from '../casa/grain';
import { DOOR } from '../casa/house';
import type { Light } from '../casa/light';
import type { Stand } from '../casa/pose';
import { Shaft } from '../casa/shaft';
import { carved, decal, lettering, litBy, shell, slab } from '../casa/shell';
import { Stage } from '../casa/stage';
import { View } from '../casa/view';
import { dice } from '../lib/dice';
import type { Sun } from '../lib/sun';
import { anatomy } from './chart';
import { archAt, BAYS, CLOCK, FAN, GLOBE, LAMPS, MAPLE, MAT, OPENINGS, plan, ROOM, VAULT, WINDOW, X } from './plan';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = -10.2;
export const stand: Stand = { x: X, eye: 2.42, z: BACK, up: 0.37, down: 0.5, far: BACK - ROOM.north, half: 5.2 };

/** Everything in the shell that is not simply made of wood. */
const APART = ['floor', 'north', 'south', 'west', 'east', 'boards', 'mat', 'chart', 'score'];

/** The gym, without anybody in it. */
export class Gym {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, ROOM.north + 0.005]);
  private view = new View([X, 4.6, BAYS[2]!], outside());
  private shafts = [[ROOM.west, ROOM.east], [ROOM.east, ROOM.west]].flatMap(([x, until]) => BAYS.map((z) =>
    new Shaft({ at: [x!, (WINDOW.sill + WINDOW.top) / 2, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, until: until! })));
  /** The door to the library, seen from in here. */
  readonly door = new Door(made, probe('door'), { x: X, z: ROOM.south + 0.03, wide: DOOR.wide, high: DOOR.high, hinge: 1 });
  private globes = made({ colour: '#efe6d2', lit: probe('lamp') });
  private glow: Glow;

  /** `shade` is who stands on the mat, as far as the light is concerned. */
  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, small: boolean, shade?: { value: THREE.Vector4[] }) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 2.1, BAYS[2]!], small, warmth: [1, 0.72, 0.46] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    const solid = <T extends THREE.Mesh>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Mesh>(m: T): T => stage.large(m);

    large(solid(stage.shaped(made(), () => shell(plan, (tag) => !APART.includes(tag ?? '')))));
    large(solid(stage.shaped(made({ boards: 0.115 }), () => shell(plan, (tag) => tag === 'boards'))));
    large(solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan, (tag) => tag !== 'vault'))));
    large(solid(this.vault()));
    this.walls();
    this.floor(shade);

    solid(new THREE.Mesh(decal(plan, boxOf('chart'), 'Z', [0, 0, 1, 1], 0), made({ map: anatomy() })));
    scene.add(large(this.view.mesh), ...this.shafts.map((s) => s.mesh), this.clock.group);
    scene.add(this.door.group);

    // Milk glass, with a light inside.
    this.glow = new Glow(scene);
    const globes = new THREE.InstancedMesh(new THREE.SphereGeometry(GLOBE, small ? 20 : 32, small ? 14 : 22), this.globes, LAMPS.length);
    LAMPS.forEach((at, i) => {
      globes.setMatrixAt(i, new THREE.Matrix4().setPosition(...at));
      this.glow.add(at, 1.5);
    });
    globes.frustumCulled = false;
    scene.add(large(globes));
  }

  /** Boards, side by side, all around the bend. */
  private vault(): THREE.Mesh {
    return this.stage.shaped(made({ lit: 'corners', boards: 0.135 }), () => {
      const g = carved(plan, (tag) => tag === 'vault');
      const [p, grain] = [g.attributes.position!, g.attributes.grain!];
      for (let i = 0; i < p.count; i++) grain.setY(i, (Math.atan2(p.getX(i) - X, p.getY(i) - VAULT.y) * VAULT.r) / CUT[1]);
      return g;
    });
  }

  /** Plaster, with holes in it for the windows and the door. */
  private walls(): void {
    const { west, east, north, south, top } = ROOM;
    const sheet = (from: number, to: number, high: number) => new THREE.Shape([[from, 0], [to, 0], [to, high], [from, high]].map(([x, y]) => new THREE.Vector2(x, y)));
    const plaster = made();
    const add = (tag: string, side: 'x' | 'X' | 'z' | 'Z', g: THREE.BufferGeometry) => this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf(tag), side, 1, g), plaster)));

    for (const [tag, x, s] of [['west', west, -1], ['east', east, 1]] as const) {
      const wall = sheet(...([north * s, south * s].sort((a, b) => a - b) as [number, number]), 4.1);
      for (const c of BAYS) {
        const { half, sill } = WINDOW;
        const hole = new THREE.Path().moveTo(c * s - half, sill);
        for (let i = 0; i <= 14; i++) hole.lineTo(c * s - half + (i / 7) * half, archAt(-half + (i / 7) * half));
        wall.holes.push(hole.lineTo(c * s + half, sill).closePath() as THREE.Path);
      }
      add(tag, s < 0 ? 'X' : 'x', new THREE.ShapeGeometry(wall).rotateY((-s * Math.PI) / 2).translate(x, 0, 0));
    }
    const gable = sheet(west, east, top);
    gable.holes.push(new THREE.Path().moveTo(X - FAN.r, FAN.y).absarc(X, FAN.y, FAN.r, Math.PI, 0, true).closePath() as THREE.Path);
    add('north', 'Z', new THREE.ShapeGeometry(gable, 24).translate(0, 0, north));
    const back = sheet(-east, -west, top);
    back.holes.push(new THREE.Path([[-X - DOOR.wide / 2, 0], [-X - DOOR.wide / 2, DOOR.high], [-X + DOOR.wide / 2, DOOR.high], [-X + DOOR.wide / 2, 0]].map(([x, y]) => new THREE.Vector2(x, y))));
    add('south', 'z', new THREE.ShapeGeometry(back).rotateY(Math.PI).translate(0, 0, south));
  }

  private floor(shade?: { value: THREE.Vector4[] }): void {
    const i = boxOf('floor');
    const flat = (m: THREE.Mesh) => (this.stage.solid(m).castShadow = false);
    flat(this.stage.large(new THREE.Mesh(slab(plan, i), made({ skin: MAPLE, parquet: 'strips', shade }))));

    // Lines, painted on it a long time ago.
    const paint = made({ skin: { colour: '#5d1f1b', grain: 'mottled', depth: 0.7, gloss: 0.5 }, shade, more: { transparent: true, opacity: 0.74, polygonOffset: true, polygonOffsetFactor: -2 } });
    const line = (g: THREE.BufferGeometry) => flat(new THREE.Mesh(litBy(plan, i, 'Y', 1, g.rotateX(-Math.PI / 2).translate(MAT.x, 0.0015, MAT.z)), paint));
    line(new THREE.RingGeometry(2.32, 2.4, 96));
    for (const s of [-1, 1]) line(new THREE.PlaneGeometry(0.06, 12.4).translate(s * 4.05, 0, 0));
    for (const s of [-1, 1]) line(new THREE.PlaneGeometry(8.04, 0.06).translate(0, s * 6.17, 0));

    // A mat of old leather: four pieces, sewn together, with a button here and there.
    const at = boxOf('mat');
    this.stage.solid(new THREE.Mesh(shell(plan, (tag) => tag === 'mat'), made()));
    const top = new THREE.Mesh(decal(plan, at, 'Y', [0, 0, 1, 1], 0.0008), made({ map: leather(), shade }));
    top.receiveShadow = true;
    this.scene.add(top);
  }

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps, night } = light;
    // The sky is brightest around the sun, so one side of the room gets more of it.
    const lean = Math.sin(sun.from) * Math.min(1, Math.max(0, Math.sin(sun.height) * 3 + 0.2)) * 0.34;
    const l = air.uLight.value;
    for (const [i, much] of [[0, 1 - lean], [2, 1 + lean]] as const) {
      l[i]!.setRGB(sky[0] * 0.98, sky[1] * 0.96, sky[2] * 0.93).multiplyScalar(much);
      l[i + 1]!.setRGB(sky[0] * 1.0, sky[1] * 0.91, sky[2] * 0.8).multiplyScalar(much);
    }
    l[4]!.setRGB(lamps[0] * 0.8, lamps[1] * 0.86, lamps[2] * 0.95);
    l[5]!.setRGB(lamps[0] * 0.62, lamps[1] * 0.62, lamps[2] * 0.62);
    const on = Math.min(1, (Math.max(...lamps) / 2.6) * 1.2);
    this.globes.emissive.setRGB(1.5, 1.12, 0.68).multiplyScalar(on ** 1.6 * 1.25);
    this.glow.colour.setRGB(0.42, 0.27, 0.125).multiplyScalar(on ** 2 * (0.35 + 0.65 * night));
    this.view.light(light, sun);
    this.stage.shine(light, sun);
    for (const s of this.shafts) s.set(this.stage.to, light.sun);
  }
}

/** There are windows on three sides, so what is outside goes around the room. */
function outside(): THREE.BufferGeometry {
  const [r, times] = [15.5, 5];
  const g = new THREE.CylinderGeometry(r, r, (Math.PI * r) / times, 80, 1, true, Math.PI / 2 - 0.5, Math.PI + 1);
  const uv = g.attributes.uv!;
  // The middle of the picture is straight ahead.
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 - (uv.getX(i) - 0.5) * ((Math.PI + 1) / (Math.PI * 2)) * times);
  return g;
}

/** The top of the mat, drawn. */
function leather(): THREE.CanvasTexture {
  const N = 1024;
  return lettering(N, N, (g) => {
    const random = dice(12);
    g.fillStyle = '#3d4833';
    g.fillRect(0, 0, N, N);
    // Darker around the edge, lighter where people have been.
    const worn = g.createRadialGradient(N / 2, N / 2, N * 0.06, N / 2, N / 2, N * 0.7);
    for (const [at, c] of [[0, 'rgb(150 146 100 / .36)'], [0.45, 'rgb(112 114 78 / .2)'], [1, 'rgb(14 18 10 / .5)']] as const) worn.addColorStop(at, c);
    g.fillStyle = worn;
    g.fillRect(0, 0, N, N);
    for (let i = 0; i < 1500; i++) {
      const [x, y, r] = [random() * N, random() * N, 2 + random() ** 3 * 46];
      const spot = g.createRadialGradient(x, y, 0, x, y, r);
      const c = random() < 0.55 ? '14 18 9' : '158 154 108';
      spot.addColorStop(0, `rgb(${c} / ${0.05 + random() * 0.06})`);
      spot.addColorStop(1, `rgb(${c} / 0)`);
      g.fillStyle = spot;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Fine scratches.
    g.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const [x, y, a, long] = [random() * N, random() * N, random() * 7, 10 + random() * 60];
      g.strokeStyle = `rgb(${random() < 0.5 ? '16 20 10' : '176 172 128'} / ${0.06 + random() * 0.1})`;
      g.lineWidth = 0.6 + random();
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * long * 0.5 + random() * 8, y + Math.sin(a) * long * 0.5, x + Math.cos(a) * long, y + Math.sin(a) * long);
      g.stroke();
    }
    // Seams: a groove, and stitches to both sides of it.
    const seam = (x0: number, y0: number, x1: number, y1: number) => {
      const [dx, dy] = [Math.sign(y1 - y0), Math.sign(x1 - x0)];
      const stroke = (paint: string, wide: number, off: number, dash: number[] = []) => {
        g.strokeStyle = paint;
        g.lineWidth = wide;
        g.setLineDash(dash);
        g.beginPath();
        g.moveTo(x0 + dx * off, y0 + dy * off);
        g.lineTo(x1 + dx * off, y1 + dy * off);
        g.stroke();
      };
      stroke('rgb(12 14 7 / .3)', 16, 0);
      stroke('rgb(12 13 7 / .85)', 3.2, 0);
      stroke('rgb(170 170 124 / .3)', 1.6, 3);
      for (const off of [-9, 9]) stroke('rgb(236 204 150 / .75)', 1.9, off, [9, 7]);
    };
    for (const t of [0.5]) {
      seam(N * t, 0, N * t, N);
      seam(0, N * t, N, N * t);
    }
    const rim = N * 0.034;
    for (const [a, b, c, d] of [[rim, rim, N - rim, rim], [rim, N - rim, N - rim, N - rim], [rim, rim, rim, N - rim], [N - rim, rim, N - rim, N - rim]] as const) seam(a, b, c, d);
    g.setLineDash([]);
    for (const x of [0.27, 0.73])
      for (const y of [0.27, 0.73]) {
        const [a, b] = [x * N, y * N];
        const dent = g.createRadialGradient(a, b, 4, a, b, 40);
        dent.addColorStop(0, 'rgb(10 12 6 / .5)');
        dent.addColorStop(1, 'rgb(10 12 6 / 0)');
        g.fillStyle = dent;
        g.fillRect(a - 40, b - 40, 80, 80);
        const button = g.createRadialGradient(a - 3, b - 4, 1, a, b, 11);
        button.addColorStop(0, '#8a8a5c');
        button.addColorStop(1, '#2c3422');
        g.fillStyle = button;
        g.beginPath();
        g.arc(a, b, 10.5, 0, 7);
        g.fill();
      }
  });
}
