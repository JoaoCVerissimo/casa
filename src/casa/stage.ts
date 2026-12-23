import * as THREE from 'three';
import type { Sun } from '../lib/sun';
import { drawGrain } from './grain';
import type { Light } from './light';
import { Mirror, type Air } from './material';
import type { Opening, Plan, Vec } from './plan';

/** What every room has: a scene, the sun that comes in, and a mirror for everything that is polished. */
export class Stage {
  readonly scene = new THREE.Scene();
  /** Towards the sun. */
  readonly to: THREE.Vector3;
  private sun = new THREE.DirectionalLight('#ffffff', 1);
  private mirror: Mirror;
  private middle = new THREE.Vector3();
  /** The light has changed since anything polished last looked around. */
  private dull = true;
  private polished = -1000;

  constructor(
    readonly renderer: THREE.WebGLRenderer,
    private air: Air,
    private plan: Plan,
    openings: Opening[],
    { mirror, small, warmth }: {
      /** Where the mirror hangs. */
      mirror: Vec;
      small: boolean;
      /** The colour sunlight has once it has bounced off the floor. */
      warmth: Vec;
    },
  ) {
    this.small = small;
    this.warmth = warmth;
    this.to = air.uSun.value;
    air.uGrain.value = drawGrain(renderer, small ? 512 : 1024);
    this.mirror = new Mirror(air, ...mirror);

    // The shadow of the sun only has to cover the beams that come in.
    const { sun, middle } = this;
    for (const o of openings) middle.add(new THREE.Vector3(...o.at).divideScalar(openings.length));
    const reach = Math.max(...openings.map((o) => new THREE.Vector3(...o.at).distanceTo(middle) + (o.kind === 'round' ? o.r : Math.hypot(o.wide, o.kind === 'flat' ? o.deep : o.high) / 2))) + 0.25;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 42 });
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    sun.shadow.radius = 2.5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    sun.shadow.autoUpdate = false;
    sun.castShadow = true;
    sun.target.position.copy(middle);
    this.scene.add(sun, sun.target);
  }

  readonly small: boolean;
  private warmth: Vec;

  /** Puts something solid into the room. */
  solid<T extends THREE.Object3D>(it: T): T {
    it.castShadow = it.receiveShadow = true;
    this.scene.add(it);
    return it;
  }

  /** Sets the sun, and works out what its patch of light gives back to the room. */
  shine(light: Light, { height, from }: Sun): void {
    const { to, middle, air, sun } = this;
    const flat = Math.cos(height);
    to.set(Math.sin(from) * flat, Math.sin(height), -Math.cos(from) * flat);
    sun.visible = Math.max(...light.sun) > 0.001 && to.y > 0.01;
    sun.color.setRGB(...light.sun);
    sun.position.copy(middle).addScaledVector(to, 5);

    // Where the middle of the beam lands: whatever it gets to first.
    const { west, east, north, south } = this.plan.walls;
    const inset = 0.7;
    const reach = (away: number, speed: number) => (speed > 1e-4 && away > 0.05 ? away / speed : 99);
    const lands: [number, Vec][] = [
      [reach(middle.y, to.y), [0, 1, 0]],
      [reach(middle.z - north - inset, to.z), [0, 0, 1]],
      [reach(south - inset - middle.z, -to.z), [0, 0, -1]],
      [reach(middle.x - west - inset, to.x), [1, 0, 0]],
      [reach(east - inset - middle.x, -to.x), [-1, 0, 0]],
    ];
    const [far, face] = lands.reduce((a, b) => (b[0] < a[0] ? b : a));
    air.uPatchFace.value.set(...face);
    air.uPatch.value.copy(middle).addScaledVector(to, -far).addScaledVector(air.uPatchFace.value, 0.4);
    const [r, g, b] = this.warmth;
    air.uPatchGlow.value.setRGB(light.sun[0] * r, light.sun[1] * g, light.sun[2] * b).multiplyScalar(0.14 * Math.max(0, to.y) ** 0.5);
    this.stir();
  }

  /** Something that throws a shadow has moved, or the light has changed. */
  stir(): void {
    this.sun.shadow.needsUpdate = true;
    this.dull = true;
  }

  /** Lets everything polished see the room as it is now, though not on every frame of a day that flies by. */
  polish(): void {
    const now = performance.now();
    if (!this.dull || now - this.polished < 200) return;
    this.dull = false;
    this.polished = now;
    this.mirror.look(this.renderer, this.scene);
  }

  /** After the graphics card has forgotten everything. */
  restore(): void {
    this.air.uGrain.value = drawGrain(this.renderer, this.small ? 512 : 1024);
    this.stir();
  }
}
