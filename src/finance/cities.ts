import * as THREE from 'three';
import { Glow } from '../casa/glow';
import { decal, together } from '../casa/shell';
import { ball, sawn, turned } from '../casa/shapes';
import type { Stage } from '../casa/stage';
import { there } from '../lib/zones';
import { EXCHANGES, state } from './market/hours';
import { dial, plates } from './patterns';
import { CITIES, plan, ROOM, SMALL } from './plan';
import { made } from './stuff';

/** The lamp on top of a clock is on while they are working there. */
const LAMP = { y: SMALL.y + SMALL.r * 1.13 + 0.026, r: 0.021 } as const;

/** Clocks for six cities, each with a lamp that says whether its exchange is open. */
export class Cities {
  /** All of them, for whoever wants to touch or to redraw them. */
  readonly box = new THREE.Box3();
  private hours: THREE.InstancedMesh;
  private minutes: THREE.InstancedMesh;
  private lamps: THREE.InstancedMesh;
  private glow: Glow;
  private halos: THREE.Object3D[] = [];
  private at = NaN;
  private stale = false;
  private m = new THREE.Matrix4();

  constructor(stage: Stage) {
    const { r, y } = SMALL;
    const { north } = ROOM;
    const point = () => new THREE.InstancedBufferAttribute(new Float32Array(CITIES.map((c) => c.spot)), 1);
    const many = (shape: THREE.BufferGeometry, material: THREE.Material, high: number = y, out = 0) => {
      shape.setAttribute('point', point());
      const it = new THREE.InstancedMesh(shape, material, CITIES.length);
      CITIES.forEach(({ x }, i) => it.setMatrixAt(i, this.m.makeTranslation(x, high, north + out)));
      it.frustumCulled = false;
      stage.scene.add(it);
      return it;
    };
    many(turned([[r * 0.9, 0.022], [r * 0.93, 0.034], [r, 0.043], [r * 1.07, 0.04], [r * 1.12, 0.026], [r * 1.13, 0.008], [r * 1.13, 0]], 44).rotateX(Math.PI / 2), made({ skin: 'brass', lit: 'copy' }));
    many(new THREE.CircleGeometry(r * 0.93, 40).translate(0, 0, 0.02), made({ map: dial(), lit: 'copy' }));
    const steel = made({ skin: { colour: '#241a17', grain: 'mottled', depth: 0.1, gloss: 0.4 }, lit: 'copy' });
    const hand = (outline: [number, number][], z: number) => many(sawn([...outline, ...[...outline].reverse().map(([a, b]): [number, number] => [-a, b])].map(([a, b]): [number, number] => [a * r, b * r]), 0.003), steel, y, z);
    this.hours = hand([[0.03, -0.18], [0.06, 0], [0.045, 0.3], [0.09, 0.4], [0, 0.6]], 0.026);
    this.minutes = hand([[0.024, -0.22], [0.045, 0], [0.026, 0.66], [0, 0.88]], 0.031);
    many(new THREE.CylinderGeometry(r * 0.07, r * 0.08, 0.008, 16).rotateX(Math.PI / 2), made({ skin: 'brass', lit: 'copy' }), y, 0.035);

    // A drop of green glass in a brass cup.
    many(turned([[0.012, 0], [0.013, 0.012], [LAMP.r * 1.16, 0.022], [LAMP.r * 1.2, 0.032], [LAMP.r * 1.05, 0.034]], 18).translate(0, -LAMP.r * 1.5, 0), made({ skin: 'brass', lit: 'copy' }), LAMP.y, 0.028);
    this.lamps = many(ball(LAMP.r, 18, 12), made({ skin: { colour: '#1d3a28', grain: 'mottled', depth: 0, gloss: 0.9 }, lit: 'copy' }), LAMP.y, 0.028);
    this.lamps.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CITIES.length * 3).fill(1), 3);
    this.glow = new Glow(stage.scene);
    this.glow.colour.setRGB(0.32, 0.72, 0.3);
    for (const { x } of CITIES) this.halos.push(this.glow.add([x, LAMP.y, north + 0.06], 0.2));

    // Their names, and Lisbon under the large one.
    const names = [...CITIES.map(({ id }) => EXCHANGES.find((e) => e.id === id)!.city), 'Lisbon'];
    const signs = plan.boxes.flatMap((b, i) => (b.tag === 'plate' ? [i] : [])).map((i, k) => {
      const g = decal(plan, i, 'Z', [0, 0, 1, 1], 0.0008);
      const uv = g.attributes.uv!;
      for (let c = 0; c < uv.count; c++) uv.setY(c, (names.length - 1 - k + uv.getY(c)) / names.length);
      return g;
    });
    stage.scene.add(new THREE.Mesh(together(signs, [['position', 3], ['normal', 3], ['uv', 2], ['sheet', 2], ['cave', 1]]), made({ map: plates(names), skin: { colour: '#ffffff', grain: 'mottled', depth: 0.05, gloss: 0.5 }, colour: '#ffffff' })));

    const [first, last] = [CITIES[0]!, CITIES.at(-1)!];
    this.box.set(new THREE.Vector3(first.x - r * 1.2, SMALL.plate - 0.04, north), new THREE.Vector3(last.x + r * 1.2, LAMP.y + 0.05, north + 0.08));
  }

  /** Sets all of them to a moment. Nothing happens within the same minute. */
  set(now: number): void {
    const minute = Math.floor(now / 60_000);
    if (minute === this.at) return;
    this.at = minute;
    this.stale = true;
    CITIES.forEach(({ id, x }, i) => {
      const it = EXCHANGES.find((e) => e.id === id)!;
      const { minutes } = there(it.zone, minute * 60_000);
      for (const [hand, around, z] of [[this.hours, 720, 0.026], [this.minutes, 60, 0.031]] as const) {
        hand.setMatrixAt(i, this.m.makeRotationZ(-(minutes / around) * Math.PI * 2).setPosition(x, SMALL.y, ROOM.north + z));
        hand.instanceMatrix.needsUpdate = true;
      }
      const { open } = state(it, minute * 60_000);
      this.halos[i]!.visible = open;
      this.lamps.instanceColor!.setXYZ(i, ...((open ? [6, 9.5, 5.4] : [0.8, 0.8, 0.8]) as [number, number, number]));
    });
    this.lamps.instanceColor!.needsUpdate = true;
  }

  /** Where something has changed since the last time, if anything has. */
  changed(): THREE.Box3 | false {
    const was = this.stale;
    this.stale = false;
    return was && this.box;
  }

  /** How bright the lamps look depends on how dark the rest is. */
  light(night: number): void {
    this.glow.colour.setRGB(0.3, 0.7, 0.28).multiplyScalar(0.55 + 0.45 * night);
  }
}
