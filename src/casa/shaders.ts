import * as THREE from 'three';
import { breather } from './breath';
import { Bright } from './bright';
import type { Kind } from './lit';
import { Stuff } from './material';
import { casts } from './shadow';

/**
 * Shaders get built by the graphics card, on the side. That only works as long as nobody asks for one before
 * it is finished: then the whole page stands still. So whatever a room is made of is sent there as early as
 * possible, and nobody sees the room before all of it has come back.
 */

/** Sends off what every room is made of, even before anybody knows what is in it. That takes the card longer than all the rest. */
export function ahead(renderer: THREE.WebGLRenderer, kinds: readonly Kind[]): void {
  const shape = new THREE.BufferGeometry();
  const all = [...kinds.map((kind) => new Stuff(kind)), new Bright(), casts(new THREE.Mesh()).customDepthMaterial!];
  renderer.compile(new THREE.Scene().add(...all.map((it) => new THREE.Mesh(shape, it))), new THREE.PerspectiveCamera());
}

/** The shaders of everything in a scene. */
export class Shaders {
  /** What has been sent off already. */
  private sent = new Set<THREE.Material>();

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.Camera = new THREE.PerspectiveCamera(),
  ) {}

  /** Sends off whatever is new. */
  async send(pause = breather()): Promise<void> {
    for (const it of this.fresh()) {
      this.renderer.compile(it, this.camera, this.scene);
      await pause();
    }
  }

  private fresh(): THREE.Object3D[] {
    const all: THREE.Object3D[] = [];
    const add = (m: THREE.Material, it: () => THREE.Object3D) => {
      if (this.sent.has(m)) return;
      this.sent.add(m);
      all.push(it());
    };
    this.scene.traverse((o) => {
      const { material, geometry } = o as THREE.Mesh;
      if (!material) return;
      for (const m of [material].flat()) add(m, () => o);
      if (o.castShadow) add(casts(o).customDepthMaterial!, () => new THREE.Mesh(geometry, o.customDepthMaterial));
    });
    return all;
  }
}

/** Waits until every shader there is can be used. */
export async function finished(renderer: THREE.WebGLRenderer, pause: () => Promise<void>): Promise<void> {
  const all = renderer.info.programs as unknown as { isReady(): boolean; getUniforms(): unknown }[];
  while (!all.every((it) => it.isReady())) await new Promise((go) => setTimeout(go, 8));
  // The first use of each one asks the card a question. That is quick for as long as it has nothing else to do.
  for (const it of [...all]) {
    it.getUniforms();
    await pause();
  }
}
