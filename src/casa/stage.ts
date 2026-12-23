import * as THREE from 'three';
import type { Sun } from '../lib/sun';
import { breather } from './breath';
import { Grain } from './grain';
import type { Light } from './light';
import { LARGE, Mirror, type Air } from './material';
import type { Opening, Plan, Vec } from './plan';
import { finished, Shaders } from './shaders';

/** The same wood everywhere. */
let grain: Grain | undefined;

/** What every room has: a scene, the sun that comes in, and a mirror for everything that is polished. */
export class Stage {
  readonly scene = new THREE.Scene();
  /** Towards the sun. */
  readonly to: THREE.Vector3;
  private sun = new THREE.DirectionalLight('#ffffff', 1);
  /** Whether there is any of it in here. */
  private up = false;
  private mirror: Mirror;
  private shaders: Shaders;
  /** What somebody still has to work out. */
  private work: (() => void)[] = [];
  /** The middle of what the sun comes in through, and how far it is from there to the last corner of it. */
  private middle = new THREE.Vector3();
  private reach = 0;
  /** The light has changed since anything polished last looked around. */
  private dull = true;
  private polished = -1000;

  constructor(
    readonly renderer: THREE.WebGLRenderer,
    private air: Air,
    /** The light that has been measured in here, once it has been downloaded. */
    private sheet: Promise<THREE.Texture>,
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
    this.warmth = warmth;
    this.to = air.uSun.value;
    grain ??= new Grain(renderer, small ? 512 : 1024);
    this.mirror = new Mirror(air, ...mirror);
    this.shaders = new Shaders(renderer, this.scene);

    const { sun } = this;
    sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
    sun.shadow.radius = 2.5;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    sun.shadow.autoUpdate = false;
    // The mirror needs the sun as well, and small things throw shadows no matter who is looking.
    sun.layers.enable(LARGE);
    sun.shadow.camera.layers.enable(LARGE);
    sun.castShadow = true;
    this.scene.add(sun, sun.target);
  }

  private warmth: Vec;

  /** Puts something solid into the room. */
  solid<T extends THREE.Object3D>(it: T): T {
    it.castShadow = it.receiveShadow = true;
    this.scene.add(it);
    return it;
  }

  /** Has something show up in everything that is polished. That is for walls, floors, and lights. */
  large<T extends THREE.Object3D>(it: T): T {
    it.layers.enable(LARGE);
    return it;
  }

  /** Something whose shape takes a while to work out. That happens at the end, when the graphics card has got something to do as well. */
  shaped(material: THREE.Material, shape: () => THREE.BufferGeometry): THREE.Mesh {
    // Until then it is a single point. Its shader depends on whether there are normals.
    const point = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) point.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3), 3));
    const it = new THREE.Mesh(point, material);
    this.later(() => (it.geometry = shape()));
    return it;
  }
  later(work: () => void): void {
    this.work.push(work);
  }

  /** For what is as large as the room, and always in sight. That saves working out where all of its corners are. */
  whole<T extends THREE.Mesh>(it: T): T {
    const { west, east, north, south, top } = this.plan.walls;
    const all = new THREE.Sphere(new THREE.Vector3((west + east) / 2, top / 2, (north + south) / 2), Math.hypot(east - west, top, south - north) / 2);
    it.geometry.boundingSphere = all;
    if (it instanceof THREE.InstancedMesh) it.boundingSphere = all;
    it.frustumCulled = false;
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
    this.up = Math.max(...light.sun) > 0.001 && to.y > 0.01;
    // At night it is still there, only black. Without it, everything would need new shaders in the morning.
    sun.color.setRGB(...light.sun).multiplyScalar(this.up ? 1 : 0);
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
    if (!this.up) return false;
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

  /**
   * For whatever moves on its own. Where the sun gets to it, its shadow moves along: this works that out again, and makes
   * `part` larger by where it falls. True when there is one. It has to be asked one last time after that, for the
   * moment it is gone.
   */
  cast(box: THREE.Box3, part: THREE.Box3, was: boolean): boolean {
    const { to } = this;
    const middle = box.getCenter(new THREE.Vector3());
    const lies = this.sunny(middle, box.max.distanceTo(middle) + 0.2);
    if (!lies && !was) return false;
    this.stir(false);
    if (!this.up) return lies;
    const { west, east, north, south } = this.plan.walls;
    const [x, z] = [to.x || -1e-9, to.z || -1e-9];
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      // Down to the floor, or to a wall, if that comes first.
      const far = Math.min(p.y / to.y, (p.x - (x > 0 ? west : east)) / x, (p.z - (z > 0 ? north : south)) / z);
      part.expandByPoint(p.addScaledVector(to, -Math.max(0, far)));
    }
    return lies;
  }

  /** Something that throws a shadow has moved, or the light has changed. What is polished only cares about large things. */
  stir(large = true): void {
    if (this.up) this.sun.shadow.needsUpdate = true;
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

  /** Has the graphics card begin with whatever has come in since the last time. */
  begin(): Promise<void> {
    return this.shaders.send();
  }

  /** Gets all of it ready to be drawn, so that nobody has to wait for it later. `others` may be getting something ready of their own meanwhile. */
  async ready(others: Promise<unknown>): Promise<void> {
    const { renderer, scene } = this;
    const pause = breather();
    await grain!.begin();
    await this.begin();
    for (const work of this.work.splice(0)) {
      work();
      await pause();
    }
    await others;
    this.air.uSheet.value = await this.sheet;
    await finished(renderer, pause);
    this.air.uGrain.value = grain!.draw();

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
    this.air.uGrain.value = grain!.draw(true);
    this.stir();
  }
}
