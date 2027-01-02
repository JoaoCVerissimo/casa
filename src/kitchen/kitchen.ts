import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { Glow } from '../casa/glow';
import { handles } from '../casa/handles';
import type { Light } from '../casa/light';
import type { Stand } from '../casa/pose';
import { Shaft } from '../casa/shaft';
import { ball, turned } from '../casa/shapes';
import { carved, decal, litBy, shell, slab } from '../casa/shell';
import { Stage } from '../casa/stage';
import { around, View } from '../casa/view';
import type { Sun } from '../lib/sun';
import { azulejos, clay, embers } from './patterns';
import { CLOCK, FIRE, HEARTH, knobs, LAMPS, LIME, OPENINGS, plan, ROOM, WINDOW, WINDOWS } from './plan';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const BACK = ROOM.south - 0.62;
const X = (ROOM.west + ROOM.east) / 2;
export const stand: Stand = { x: X, eye: 2.02, z: BACK, up: 0.23, down: 0.42, far: BACK - ROOM.north, half: 3.8, least: 2 };

/** Everything in the shell that has a picture on it, or a hole in it. */
const APART = ['floor', 'west', 'tiles'];

/** The kitchen, before anybody touches what is on the table. */
export class Kitchen {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, CLOCK.z]);
  private view = new View([X, 2.55, WINDOWS[1]], around(9));
  private shafts = WINDOWS.map((z) => new Shaft({ at: [ROOM.west, (WINDOW.sill + WINDOW.top) / 2, z], wide: WINDOW.half * 2, high: WINDOW.top - WINDOW.sill, until: ROOM.east }));
  /** Enamel: dark green outside, and the colour of cream where the light is. */
  private shade = made({ skin: { colour: '#2c4a38', grain: 'mottled', depth: 0.06, gloss: 0.72 }, lit: probe('lamp') });
  private inside = made({ colour: '#e6d9b8', lit: probe('lamp'), more: { side: THREE.BackSide } });
  private bulbs = new Bright();
  private fire = new Bright({ map: embers() });
  private glow: Record<'lamps' | 'fire', Glow>;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 1.7, -14.9], small, warmth: [1, 0.74, 0.5] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    this.glow = { lamps: new Glow(scene), fire: new Glow(scene) };
    stage.large(stage.solid(stage.shaped(made(), () => shell(plan, (tag) => !APART.includes(tag ?? '')))));
    stage.large(stage.solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan))));
    this.west();
    this.tiled();
    this.lamps();
    handles(stage, made, knobs);
    scene.add(stage.large(this.view.mesh), ...this.shafts.map((s) => s.mesh), this.clock.group);
  }

  /** The wall with the windows in it. */
  private west(): void {
    const { west, north, south, top } = ROOM;
    const { half, sill, top: high } = WINDOW;
    const path = (Kind: typeof THREE.Shape | typeof THREE.Path, points: [number, number][]) => new Kind(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const sheet = path(THREE.Shape, [[-south, 0], [-north, 0], [-north, top], [-south, top]]) as THREE.Shape;
    for (const z of WINDOWS) sheet.holes.push(path(THREE.Path, [[-z - half, sill], [-z - half, high], [-z + half, high], [-z + half, sill]]));
    this.stage.large(this.stage.solid(new THREE.Mesh(litBy(plan, boxOf('west'), 'X', 1, new THREE.ShapeGeometry(sheet).rotateY(Math.PI / 2).translate(west, 0, 0)), made({ skin: LIME }))));
  }

  /** The floor, and the wall behind the stove. */
  private tiled(): void {
    const { stage } = this;
    const floor = plan.boxes[boxOf('floor')]!;
    stage.large(stage.solid(new THREE.Mesh(slab(plan, boxOf('floor')), made({ map: clay(floor.size[0], floor.size[2]) })))).castShadow = false;
    const wall = new THREE.Mesh(decal(plan, boxOf('tiles'), 'Z', [0, 0, 1, 1], 0), made({ map: azulejos(HEARTH.half * 2, HEARTH.high), skin: { colour: '#ffffff', grain: 'mottled', depth: 0.05, gloss: 0.6 } }));
    wall.receiveShadow = true;
    this.scene.add(stage.large(wall));
  }

  private lamps(): void {
    const { scene, stage, small } = this;
    for (const { x, y, z, r } of LAMPS) {
      const dome: [number, number][] = [[1.02, -0.015], [1, 0], [0.96, 0.1], [0.84, 0.28], [0.62, 0.45], [0.4, 0.56], [0.25, 0.68]].map(([a, b]) => [a! * r, b! * r]);
      const out = new THREE.Mesh(turned(dome, small ? 28 : 48), this.shade);
      const within = new THREE.Mesh(turned(dome.map(([a, b]): [number, number] => [a - 0.003, b - 0.003]), 28), this.inside);
      const bulb = new THREE.Mesh(ball(0.036, 16, 12), this.bulbs);
      bulb.position.y = 0.045;
      const lamp = new THREE.Group().add(out, within, bulb);
      lamp.position.set(x, y, z);
      scene.add(lamp);
      this.glow.lamps.add([x, y + 0.02, z], 1.5);
    }
    const fire = new THREE.Mesh(new THREE.PlaneGeometry(FIRE.wide, FIRE.high), this.fire);
    fire.position.set(FIRE.x, FIRE.y, FIRE.z);
    scene.add(fire);
    this.glow.fire.add([FIRE.x, FIRE.y, FIRE.z + 0.03], 0.9);
  }

  /** Sets the time of day. The fire never goes out. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps, night } = light;
    // The sky is brightest around the sun, so the west gets more of it in the evening.
    const lean = -Math.sin(sun.from) * Math.min(1, Math.max(0, Math.sin(sun.height) * 3 + 0.2)) * 0.34;
    const l = air.uLight.value;
    const on = Math.min(1, (Math.max(...lamps) / 2.6) * 1.2);
    const day = 1 - on;
    l[0]!.setRGB(sky[0] * 1.0, sky[1] * 0.97, sky[2] * 0.95).multiplyScalar((1 + lean) * (1 + 2.4 * day));
    l[1]!.setRGB(sky[0] * 1.0, sky[1] * 0.93, sky[2] * 0.84).multiplyScalar((1 + lean) * (1 + 3 * day));
    // They hang low, and whatever is right under them should keep its colour.
    l[2]!.setRGB(lamps[0] * 0.7, lamps[1] * 0.7, lamps[2] * 0.68).multiplyScalar(1 - 0.3 * day);
    l[3]!.setRGB(lamps[0] * 0.95, lamps[1] * 0.84, lamps[2] * 0.68).multiplyScalar(1 - 0.3 * day);
    l[4]!.setRGB(1.5, 0.92, 0.42).multiplyScalar(0.7 + 0.5 * night);
    l[5]!.setRGB(1.3, 0.72, 0.3).multiplyScalar(0.7 + 0.5 * night);
    this.shade.emissive.setRGB(0.012, 0.03, 0.016).multiplyScalar(on);
    this.inside.emissive.setRGB(1.9, 1.4, 0.8).multiplyScalar(on ** 1.4);
    this.bulbs.color.setRGB(0.5, 0.46, 0.38).lerp(new THREE.Color(3.2, 2.4, 1.3), on);
    this.fire.color.setRGB(2.1, 1.5, 1.1);
    this.glow.lamps.colour.setRGB(0.34, 0.22, 0.1).multiplyScalar(on ** 2 * (0.3 + 0.7 * night));
    this.glow.fire.colour.setRGB(0.3, 0.12, 0.03).multiplyScalar(0.35 + 0.65 * night);
    this.view.light(light, sun);
    this.stage.shine(light, sun);
    for (const s of this.shafts) s.set(this.stage.to, light.sun);
  }
}
