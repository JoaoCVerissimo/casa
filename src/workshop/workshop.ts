import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { Glow } from '../casa/glow';
import type { Light } from '../casa/light';
import type { Stand } from '../casa/pose';
import { inward, turned } from '../casa/shapes';
import { Shaft } from '../casa/shaft';
import { carved, litBy, shell, slab } from '../casa/shell';
import { Stage } from '../casa/stage';
import { View } from '../casa/view';
import type { Sun } from '../lib/sun';
import { CLOCK, jars, labels, LAMPS, OPENINGS, plan, pulls, ROOF, ROOM, WINDOW, WINDOWS, X } from './plan';
import { air, made, probe } from './stuff';

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

const EYE = 2.42;
const BACK = -10.2;
export const stand: Stand = { x: X, eye: EYE, z: BACK, up: 0.335, down: 0.4, far: BACK - ROOM.north, half: 5.2 };

const ENAMEL = { colour: '#234b3b', grain: 'mottled', depth: 0.06, gloss: 0.8 } as const;

/** The workshop, without the tools in it. */
export class Workshop {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [CLOCK.x, CLOCK.y, ROOM.north + 0.005]);
  private above = new Bright();
  private view = new View([X, 3.4, ROOM.north - 6]);
  private shaft = new Shaft({ at: [ROOF.x, ROOM.top, ROOF.z], wide: ROOF.wide, high: ROOF.deep });
  private inside = made({ colour: '#f2ead8', lit: probe('lamp') });
  private bulbs = new Bright();
  private glow: Glow;

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [X, 2.2, -16], small, warmth: [1, 0.74, 0.5] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    const solid = <T extends THREE.Mesh>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Mesh>(m: T): T => stage.large(m);

    large(solid(stage.shaped(made(), () => shell(plan, (tag) => !['floor', 'north', 'brick', 'roof'].includes(tag ?? '')))));
    large(solid(new THREE.Mesh(shell(plan, (tag) => tag === 'brick'), made({ skin: 'brick', bricks: true }))));
    large(solid(stage.shaped(made({ lit: 'corners' }), () => carved(plan))));
    large(solid(new THREE.Mesh(slab(plan, boxOf('floor')), made({ skin: 'floor', parquet: 'planks' })))).castShadow = false;

    // The wall with the windows in it.
    const { west, east, north, south, top } = ROOM;
    const wall = new THREE.Shape([[west, 0], [east, 0], [east, top], [west, top]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const c of WINDOWS) {
      const { half, sill, spring } = WINDOW;
      wall.holes.push(new THREE.Path().moveTo(c - half, sill).lineTo(c - half, spring).absarc(c, spring, half, Math.PI, 0, true).lineTo(c + half, sill).closePath());
    }
    large(solid(new THREE.Mesh(litBy(plan, boxOf('north'), 'Z', 1, new THREE.ShapeGeometry(wall, 20).translate(0, 0, north)), made({ skin: 'brick', bricks: true }))));

    // The ceiling, around the roof light, and the sky above that.
    const plate = new THREE.Shape([[west, north], [east, north], [east, south], [west, south]].map(([x, z]) => new THREE.Vector2(x, z)));
    const [a, b, c, d] = [ROOF.x - ROOF.wide / 2, ROOF.x + ROOF.wide / 2, ROOF.z - ROOF.deep / 2, ROOF.z + ROOF.deep / 2];
    plate.holes.push(new THREE.Path([[a, c], [a, d], [b, d], [b, c]].map(([x, z]) => new THREE.Vector2(x, z))));
    const ceiling = new THREE.Mesh(litBy(plan, boxOf('roof'), 'y', 1, new THREE.ShapeGeometry(plate).rotateX(Math.PI / 2).translate(0, top, 0)), made());
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(ROOF.wide + 0.2, ROOF.deep + 0.2).rotateX(Math.PI / 2), this.above);
    sky.position.set(ROOF.x, top + 0.34, ROOF.z);
    scene.add(large(ceiling), large(sky), large(this.view.mesh), this.shaft.mesh);

    this.small(turned([[0.005, 0], [0.006, 0.008], [0.013, 0.013], [0.014, 0.018], [0.009, 0.024], [0, 0.026]], small ? 8 : 12).rotateX(Math.PI / 2), pulls, made({ skin: 'brass', lit: 'copy' }));
    this.small(new THREE.PlaneGeometry(0.135, 0.062), labels, made({ skin: 'paper', lit: 'copy' }));
    this.jars(small);

    // Enamel on the outside, white on the inside, and a bulb.
    this.glow = new Glow(scene);
    const enamel = made({ skin: ENAMEL, lit: probe('lamp') });
    for (const { at, r } of LAMPS) {
      const outline: [number, number][] = [[0.045, 0.1], [0.052, 0.085], [r * 0.5, 0.058], [r * 0.86, 0.012], [r, -0.045], [r + 0.004, -0.052], [r - 0.002, -0.055]];
      const shade = solid(new THREE.Mesh(turned([...outline].reverse(), 36), enamel));
      const lining = new THREE.Mesh(inward(turned([...outline].slice(1, 6).reverse().map(([x, y]): [number, number] => [x - 0.003, y - 0.004]), 36)), this.inside);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 12), this.bulbs);
      for (const it of [shade, lining, bulb]) it.position.set(...at);
      scene.add(lining, large(bulb));
      this.glow.add([at[0], at[1] - 0.05, at[2]], r * 5.2);
    }
    scene.add(this.clock.group);
  }

  /** Many copies of one small thing, each with light of its own. */
  private small(shape: THREE.BufferGeometry, list: { at: [number, number, number]; turn: number; spot: number }[], material: THREE.Material): void {
    shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(list.map((l) => l.spot)), 1));
    const all = new THREE.InstancedMesh(shape, material, list.length);
    const m = new THREE.Matrix4();
    list.forEach(({ at, turn }, i) => all.setMatrixAt(i, m.makeRotationY(turn).setPosition(...at)));
    all.frustumCulled = false;
    this.scene.add(all);
  }

  private jars(small: boolean): void {
    const around = small ? 10 : 16;
    const many = (shape: THREE.BufferGeometry, material: THREE.Material, colours = false) => {
      shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(jars.map((j) => j.spot)), 1));
      const all = new THREE.InstancedMesh(shape, material, jars.length);
      const m = new THREE.Matrix4();
      jars.forEach(({ at, r, high, fill }, i) => {
        all.setMatrixAt(i, m.makeScale(r, high, r).setPosition(...at));
        if (colours) all.setColorAt(i, new THREE.Color(fill));
      });
      all.frustumCulled = false;
      this.scene.add(all);
    };
    many(turned([[0, 0.03], [0.9, 0.03], [0.9, 0.68], [0.6, 0.72], [0, 0.7]], around), made({ colour: '#ffffff', lit: 'copy' }), true);
    many(turned([[0.8, 0.88], [0.84, 0.9], [0.84, 1.0], [0.78, 1.03], [0, 1.03]], around), made({ skin: 'brass', lit: 'copy' }));
    const glass = made({ skin: { colour: '#dfe6da', grain: 'mottled', depth: 0, gloss: 0.9 }, lit: 'copy', more: { transparent: true, opacity: 0.16, depthWrite: false } });
    many(turned([[0.92, 0], [1, 0.03], [1, 0.74], [0.8, 0.86], [0.8, 0.9]], around), glass);
  }

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps } = light;
    const l = air.uLight.value;
    l[0]!.setRGB(sky[0] * 1.7, sky[1] * 1.68, sky[2] * 1.66);
    l[1]!.setRGB(sky[0] * 1.42, sky[1] * 1.27, sky[2] * 1.1);
    l[2]!.setRGB(...lamps);
    l[4]!.setRGB(lamps[0] * 0.72, lamps[1] * 0.65, lamps[2] * 0.55);
    this.above.color.setRGB(...light.above);
    const on = Math.min(1, (Math.max(...lamps) / 2.6) * 1.2);
    this.inside.emissive.setRGB(1.15, 0.84, 0.5).multiplyScalar(on * 0.95);
    this.bulbs.color.setRGB(0.7, 0.62, 0.5).lerp(new THREE.Color(2.9, 2.2, 1.4), on);
    this.glow.colour.setRGB(0.3, 0.19, 0.085).multiplyScalar(on);
    this.view.light(light, sun);
    this.stage.shine(light, sun);
    this.shaft.set(this.stage.to, light.sun);
  }
}

