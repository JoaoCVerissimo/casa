import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { Glow } from '../casa/glow';
import type { Light } from '../casa/light';
import type { Side } from '../casa/plan';
import type { Stand } from '../casa/pose';
import { Shaft } from '../casa/shaft';
import { rod, turned } from '../casa/shapes';
import { carved, decal, dress, litBy, shell, slab } from '../casa/shell';
import { Stage } from '../casa/stage';
import { around, View } from '../casa/view';
import type { Sun } from '../lib/sun';
import { damask, harmonograph, INTERVALS, keys, pleats, rug, score } from './patterns';
import { ALCOVE, BARS, CLOCK, knobs, LAMPS, NICHE, OPENINGS, PARQUET, PICTURES, plan, ROOM, RUG, WINDOW, WINDOWS, X } from './plan';
import { Sleeves } from './sleeves';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = -10.2;
export const stand: Stand = { x: X, eye: 2.02, z: BACK, up: 0.3, down: 0.36, far: BACK - ROOM.north, half: 4.7 };

/** Everything in the shell that is not simply made of wood. */
const APART = ['front', 'floor', 'north', 'south', 'west', 'east', 'boards', 'arch', 'sleeves', 'keys', 'score', ...PICTURES.map((_, i) => `picture ${i}`)];

/** The music room, before anybody puts a record on. */
export class Music {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, ROOM.north + 0.03]);
  private view = new View([X, 2.55, WINDOWS[1]], around(9));
  private shafts = WINDOWS.map((z) => new Shaft({ at: [ROOM.west, (WINDOW.sill + WINDOW.top) / 2, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, until: ROOM.east }));
  private shades = made({ colour: '#dcc495', map: pleats(), mapped: 'glow', lit: probe('shade'), more: { side: THREE.DoubleSide } });
  private bars = new Bright();
  readonly sleeves = new Sleeves();
  private glow: Record<'large' | 'small', Glow>;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 1.9, WINDOWS[1]], small, warmth: [1, 0.7, 0.44] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    const solid = <T extends THREE.Object3D>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Object3D>(m: T): T => stage.large(m);
    this.glow = { large: new Glow(scene), small: new Glow(scene) };

    large(solid(stage.shaped(made(), () => shell(plan, (tag) => !APART.includes(tag ?? '')))));
    large(solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan))));
    large(solid(stage.shaped(made({ spines: true }), () => shell(plan, (tag) => tag === 'sleeves'))));
    this.walls();
    this.floor();
    this.paper();
    this.lamps();
    this.handles();
    solid(this.sleeves.mesh);
    scene.add(large(this.view.mesh), ...this.shafts.map((s) => s.mesh), this.clock.group);
  }

  /** Silk, with holes in it for the windows. */
  private walls(): void {
    const { west, east, north, south, top } = ROOM;
    const sheet = (from: number, to: number) => new THREE.Shape([[from, 0], [to, 0], [to, top], [from, top]].map(([x, y]) => new THREE.Vector2(x, y)));
    const silk = made({ map: damask() });
    const add = (tag: string, side: Side, g: THREE.BufferGeometry) => this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf(tag), side, 1, g), silk)));
    const long = sheet(-south, -north);
    for (const z of WINDOWS) long.holes.push(new THREE.Path([[-z - WINDOW.half, WINDOW.sill], [-z - WINDOW.half, WINDOW.top], [-z + WINDOW.half, WINDOW.top], [-z + WINDOW.half, WINDOW.sill]].map(([x, y]) => new THREE.Vector2(x, y))));
    add('west', 'X', new THREE.ShapeGeometry(long).rotateY(Math.PI / 2).translate(west, 0, 0));
    add('east', 'x', new THREE.ShapeGeometry(sheet(north, south)).rotateY(-Math.PI / 2).translate(east, 0, 0));
    const niche = () => {
      const hole = new THREE.Path().moveTo(X - NICHE.half, NICHE.sill);
      for (let i = 0; i <= 14; i++) hole.lineTo(X + NICHE.half * (i / 7 - 1), NICHE.at(NICHE.half * (i / 7 - 1)));
      return hole.lineTo(X + NICHE.half, NICHE.sill).closePath() as THREE.Path;
    };
    const far = sheet(west, east);
    far.holes.push(niche());
    add('north', 'Z', new THREE.ShapeGeometry(far).translate(0, 0, north));
    add('south', 'z', new THREE.ShapeGeometry(sheet(-east, -west)).rotateY(Math.PI).translate(0, 0, south));

    // The alcove: narrow boards behind, as high as its arch, and a wide one in front, from the arch up.
    const { half, at } = ALCOVE;
    const bow = (it: THREE.Shape, from: 1 | -1) => {
      for (let i = 0; i <= 24; i++) it.lineTo(X + from * half * (1 - i / 12), at(half * (1 - i / 12)));
      return it;
    };
    const wood = (tag: string, shape: THREE.Shape, along: 0 | 1, material: THREE.Material) => {
      const i = boxOf(tag);
      const { at: [, , z], size, skin } = plan.boxes[i]!;
      const g = dress(litBy(plan, i, 'Z', 1, new THREE.ShapeGeometry(shape).translate(0, 0, z + size[2] / 2)), skin, along);
      this.stage.large(this.stage.solid(new THREE.Mesh(g, material)));
    };
    const back = bow(new THREE.Shape().moveTo(X - half, 0).lineTo(X + half, 0) as THREE.Shape, 1);
    back.holes.push(niche());
    wood('boards', back, 1, made({ boards: 0.098 }));
    const high = plan.boxes[boxOf('arch')]!;
    const up = high.at[1] + high.size[1] / 2;
    wood('arch', bow(new THREE.Shape().moveTo(X + half, up).lineTo(X - half, up) as THREE.Shape, -1), 0, made());
  }

  private floor(): void {
    const i = boxOf('floor');
    const flat = (m: THREE.Mesh) => (this.stage.large(this.stage.solid(m)).castShadow = false);
    flat(new THREE.Mesh(slab(plan, i), made({ skin: PARQUET, parquet: 'herringbone' })));
    flat(new THREE.Mesh(litBy(plan, i, 'Y', 1, new THREE.CircleGeometry(RUG.r, 128).rotateX(-Math.PI / 2).translate(RUG.x, 0.008, RUG.z)), made({ map: rug(), colour: '#e6e0d2' })));
  }

  /** Pictures on the wall, and what lies and stands on the piano. */
  private paper(): void {
    const put = (i: number, side: Side, map: THREE.Texture) => {
      const it = new THREE.Mesh(decal(plan, i, side, [0, 0, 1, 1], 0.0006), made({ map }));
      it.receiveShadow = true;
      this.scene.add(it);
    };
    PICTURES.forEach((_, i) => put(boxOf(`picture ${i}`), 'x', harmonograph(INTERVALS[i]!)));
    put(boxOf('keys'), 'Y', keys());
    plan.boxes.flatMap((b, i) => (b.tag === 'score' ? [i] : [])).forEach((i, page) => put(i, 'Z', score(page as 0 | 1)));
    // The sides of the keys and of what they lie on.
    this.stage.solid(new THREE.Mesh(shell(plan, (tag) => tag === 'keys'), made()));
  }

  private lamps(): void {
    const { scene, stage, small } = this;
    const shades = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.64, 1, 1, small ? 24 : 36, 1, true), this.shades, LAMPS.length);
    const m = new THREE.Matrix4();
    LAMPS.forEach(({ at: [x, y, z], r, high }, i) => {
      shades.setMatrixAt(i, m.makeScale(r, high, r).setPosition(x, y, z));
      this.glow[r > 0.1 ? 'large' : 'small'].add([x, y, z], r > 0.1 ? r * 6.5 : r * 11);
    });
    shades.frustumCulled = false;
    scene.add(stage.large(shades));
    // A brass tube over the records that face the room, with the light on its lower side.
    const brass = made({ skin: 'brass', lit: probe('shows') });
    for (const { from, long } of BARS) {
      const tube = rod([0, 0, 0], [long, 0, 0], 0.011, 20);
      const light = rod([0.01, -0.0075, -0.003], [long - 0.01, -0.0075, -0.003], 0.0062, 8);
      for (const [g, material] of [[tube, brass], [light, this.bars]] as const) {
        const it = new THREE.Mesh(g, material);
        it.position.set(...from);
        scene.add(it);
      }
    }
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
    for (const [i, much] of [[0, 1 + lean], [2, 1]] as const) {
      l[i]!.setRGB(sky[0] * 1.0, sky[1] * 0.96, sky[2] * 0.91).multiplyScalar(much);
      l[i + 1]!.setRGB(sky[0] * 1.0, sky[1] * 0.87, sky[2] * 0.71).multiplyScalar(much);
    }
    l[4]!.setRGB(lamps[0] * 1.08, lamps[1] * 1.1, lamps[2] * 1.12);
    l[5]!.setRGB(lamps[0] * 0.92, lamps[1] * 0.86, lamps[2] * 0.78);
    const on = Math.min(1, (Math.max(...lamps) / 2.6) * 1.2);
    this.shades.emissive.setRGB(1.32, 0.78, 0.33).multiplyScalar(on ** 1.3 * 1.25);
    this.bars.color.setRGB(2.4, 1.72, 0.94).multiplyScalar(0.25 + 0.75 * on);
    this.glow.large.colour.setRGB(0.34, 0.19, 0.075).multiplyScalar(on ** 2 * (0.3 + 0.7 * night));
    this.glow.small.colour.setRGB(0.42, 0.25, 0.1).multiplyScalar(on ** 2 * (0.3 + 0.7 * night));
    this.view.light(light, sun);
    this.stage.shine(light, sun);
    for (const s of this.shafts) s.set(this.stage.to, light.sun);
  }
}
