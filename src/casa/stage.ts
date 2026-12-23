import * as THREE from 'three';
import type { Sun } from '../lib/sun';
import { breather } from './breath';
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
  /** The middle of what the sun comes in through, and how far it is from there to the last corner of it. */
  private middle = new THREE.Vector3();
  private reach = 0;
  /** The light has changed since anything polished last looked around. */
  private dull = true;
  private polished = -1000;

  constructor(
    readonly renderer: THREE.WebGLRenderer,
    private air: Air,
    private plan: Plan,
    private openings: Opening[],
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

    const { sun } = this;
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    sun.shadow.radius = 2.5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    sun.shadow.autoUpdate = false;
    sun.castShadow = true;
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

  /** The shadow of the sun only has to cover the beams that come in. Windows only let it in from their own side. */
  private open(): void {
    const { middle, sun, plan: { walls } } = this;
    const east = this.to.x > 0;
    const some = this.openings.filter((o) => o.kind !== 'window' || o.at[0] > (walls.west + walls.east) / 2 === east);
    middle.set(0, 0, 0);
    for (const o of some) middle.add(new THREE.Vector3(...o.at).divideScalar(some.length));
    const size = (o: Opening) => (o.kind === 'round' ? o.r : o.kind === 'flat' ? Math.hypot(o.wide, o.deep) / 2 : Math.hypot(o.wide + ((o.many ?? 1) - 1) * (o.apart ?? 0), o.high) / 2);
    const reach = Math.max(...some.map((o) => new THREE.Vector3(...o.at).distanceTo(middle) + size(o))) + 0.25;
    if (reach !== this.reach) {
      this.reach = reach;
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 42 });
      sun.shadow.camera.updateProjectionMatrix();
    }
    sun.target.position.copy(middle);
    sun.target.updateMatrixWorld();
  }

  /** Sets the sun, and works out what its patch of light gives back to the room. */
  shine(light: Light, { height, from }: Sun): void {
    const { to, middle, air, sun } = this;
    const flat = Math.cos(height);
    to.set(Math.sin(from) * flat, Math.sin(height), -Math.cos(from) * flat);
    this.open();
    sun.visible = Math.max(...light.sun) > 0.001 && to.y > 0.01;
    sun.color.setRGB(...light.sun);
    sun.position.copy(middle).addScaledVector(to, Math.max(5, this.reach));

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

  /** Whether the sun gets to somewhere. `near` is how far off it may be, in metres. */
  sunny(p: THREE.Vector3, near = 0): boolean {
    const { to } = this;
    if (!this.sun.visible) return false;
    return this.openings.some((o) => {
      const [x, y, z] = o.at;
      // As in `material.ts`: where the light would have come through the plane the opening is in.
      const t = o.kind === 'window' ? (x - p.x) / (Math.abs(to.x) < 1e-4 ? 1e-4 : to.x) : (y - p.y) / to.y;
      if (t <= 0) return false;
      const [a, b] = o.kind === 'window' ? [p.z + to.z * t - z, p.y + to.y * t - y] : [p.x + to.x * t - x, p.z + to.z * t - z];
      if (o.kind === 'round') return Math.hypot(a, b) < o.r + near;
      const wide = o.wide / 2 + (o.kind === 'window' ? (((o.many ?? 1) - 1) * (o.apart ?? 0)) / 2 : 0);
      return Math.abs(a) < wide + near && Math.abs(b) < (o.kind === 'flat' ? o.deep : o.high) / 2 + near;
    });
  }

  /** Something that throws a shadow has moved, or the light has changed. What is polished only cares about large things. */
  stir(large = true): void {
    this.sun.shadow.needsUpdate = true;
    if (large) this.dull = true;
  }

  /** Lets everything polished see the room as it is now, though not on every frame of a day that flies by. */
  polish(): void {
    const now = performance.now();
    if (!this.dull || now - this.polished < 200) return;
    this.dull = false;
    this.polished = now;
    this.mirror.look(this.renderer, this.scene);
  }

  /** Gets all of it ready to be drawn, so that nobody has to wait for it later: first the shaders, then the pictures. */
  async ready(camera: THREE.Camera): Promise<void> {
    const { renderer, scene } = this;
    const pause = breather();
    this.mirror.ready(renderer, scene, camera);
    await pause();
    renderer.compile(scene, camera);
    // They are made on the side. Whoever asks for one that is not finished stops everything until it is.
    const made = renderer.info.programs as unknown as { isReady(): boolean }[];
    while (!made.every((it) => it.isReady())) await new Promise((go) => setTimeout(go, 10));

    const pictures = new Set<THREE.Texture>();
    const add = (it: unknown) => it instanceof THREE.Texture && !it.isRenderTargetTexture && pictures.add(it);
    add(this.air.uSheet.value);
    scene.traverse((o) => {
      const { material } = o as THREE.Mesh;
      for (const m of material ? [material].flat() : []) Object.values(m).forEach(add);
    });
    for (const it of pictures) {
      renderer.initTexture(it);
      await pause();
    }
  }

  /** After the graphics card has forgotten everything. */
  restore(): void {
    this.air.uGrain.value = drawGrain(this.renderer, this.small ? 512 : 1024);
    this.stir();
  }
}
