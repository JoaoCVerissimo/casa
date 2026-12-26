import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { aim, type Pose } from '../casa/pose';
import { Shaders } from '../casa/shaders';
import { lettering } from '../casa/shell';

/**
 * Whatever moves on one of the tables. It is a small scene of its own, in front of the room. That way, a ball that rolls
 * does not mean that the whole room has to be drawn again sixty times a second.
 */
export class Front {
  readonly scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera();

  constructor(private renderer: THREE.WebGLRenderer) {}

  /** Has the graphics card learn all of it before anybody sees it. */
  ready = async (): Promise<void> => {
    await new Shaders(this.renderer, this.scene, this.camera).send();
    this.scene.traverse((it) => {
      const { map } = ((it as THREE.Mesh).material ?? {}) as { map?: THREE.Texture | null };
      if (map) this.renderer.initTexture(map);
    });
  };

  draw = (renderer: THREE.WebGLRenderer, pose: Pose, aspect: number): void => {
    aim(this.camera, pose, aspect);
    // The room is there already.
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  };

  /** The same small shape many times over. */
  many(shape: THREE.BufferGeometry, material: THREE.Material, most: number, order = 0): THREE.InstancedMesh {
    const it = new THREE.InstancedMesh(shape, material, most);
    it.frustumCulled = false;
    it.renderOrder = order;
    this.scene.add(it);
    return it;
  }

  /** Something flat and soft that lies under things, as dark as `much`. The lamps are right above the tables, so shadows are nearly round. */
  shades(most: number, much: number, order = 0): THREE.InstancedMesh {
    return this.many(FLAT, new Bright({ color: '#050302', map: (soft ??= spot()), transparent: true, opacity: much, depthWrite: false }), most, order);
  }
}

/** A square of one by one metre that lies on its back. */
export const FLAT = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

let soft: THREE.Texture | undefined;
const spot = () => lettering(64, 64, (g) => {
  const dark = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, 1], [0.35, 0.86], [0.6, 0.42], [0.82, 0.1], [1, 0]] as const) dark.addColorStop(at, `rgb(255 255 255 / ${a})`);
  g.fillStyle = dark;
  g.fillRect(0, 0, 64, 64);
});

const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
/** Puts one of many somewhere. */
export function put(it: THREE.InstancedMesh, i: number, x: number, y: number, z: number, turn: THREE.Quaternion = NONE, wide = 1, high = wide, deep = wide): void {
  it.setMatrixAt(i, m.compose(p.set(x, y, z), turn, s.set(wide, high, deep)));
}
export const NONE = new THREE.Quaternion();
