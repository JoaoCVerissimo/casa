import * as THREE from 'three';
import { breather } from './breath';

/**
 * Shaders get built by the graphics card, on the side. That only works as long as nobody asks for one before
 * it is finished: then the whole page stands still. So whatever a room is made of is sent there as early as
 * possible, and nobody sees the room before all of it has come back.
 */

/** Shadows are drawn from the back, unless there is none. This is what three.js does as well. */
const BEHIND = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as const;

/** The shaders of everything in a scene. The lights have to be in there from the start, because every shader knows how many there are. */
export class Shaders {
  /** What has been sent off already. */
  private sent = new Set<string>();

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
    const add = (key: string, it: () => THREE.Object3D) => {
      if (this.sent.has(key)) return;
      this.sent.add(key);
      all.push(it());
    };
    this.scene.traverse((o) => {
      const { material } = o as THREE.Mesh;
      const many = o instanceof THREE.InstancedMesh;
      for (const m of material ? [material].flat() : []) {
        // Things made of the same share a shader, unless one of them is drawn many times over.
        add(`${m.uuid} ${many}`, () => o);
        if (!o.castShadow || !(o instanceof THREE.Mesh)) continue;
        // three.js would only make these when it draws the first shadow.
        const { map = null, alphaMap = null, alphaTest } = m as THREE.MeshLambertMaterial;
        const side = m.shadowSide ?? BEHIND[m.side as 0 | 1 | 2];
        add(`shadow ${many} ${many && !!o.instanceColor} ${side} ${!!map} ${!!alphaMap} ${alphaTest > 0} ${!!o.geometry.attributes.normal}`, () => {
          const flat = new THREE.MeshDepthMaterial({ side, map, alphaMap, alphaTest });
          if (!many) return new THREE.Mesh(o.geometry, flat);
          const some = new THREE.InstancedMesh(o.geometry, flat, 1);
          some.instanceColor = o.instanceColor;
          return some;
        });
      }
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
