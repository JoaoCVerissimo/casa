import * as THREE from 'three';
import { Bright } from './bright';
import { exposed, MIRROR } from './screen';

/**
 * A picture of the room, for whoever moves in front of it. Drawing a room is by far the most work there is, and for
 * as long as nothing in it changes, a picture looks exactly the same.
 */
export class Backdrop {
  /** Whether there is one, and it still shows how the room looks. */
  good = false;
  private map: THREE.FramebufferTexture | null = null;
  private sheet = new Bright({ depthTest: false, depthWrite: false });
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private part = new THREE.Vector4();

  constructor(private renderer: THREE.WebGLRenderer) {
    const all = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sheet);
    all.frustumCulled = false;
    this.scene.add(all);
  }

  /** Keeps what has just been drawn: all of the window, or only a part of it. */
  keep(): void {
    const { renderer, part } = this;
    const { width, height } = renderer.domElement;
    if (this.map?.image.width !== width || this.map.image.height !== height) {
      this.free();
      this.sheet.map = this.map = new THREE.FramebufferTexture(width, height);
      renderer.initTexture(this.map);
    }
    if (renderer.getScissorTest()) renderer.getScissor(part).multiplyScalar(renderer.getPixelRatio()).round();
    else part.set(0, 0, width, height);
    const { x, y, z: wide, w: high } = part;
    const gl = renderer.getContext();
    const { __webglTexture } = renderer.properties.get(this.map) as { __webglTexture: WebGLTexture };
    renderer.state.bindTexture(gl.TEXTURE_2D, __webglTexture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x, y, x, y, Math.min(wide, width - x), Math.min(high, height - y));
    renderer.state.unbindTexture();
    this.good = true;
  }

  /** Puts it back into the window, as if the room had been drawn again. */
  show(): void {
    // It has had its last step already, so this one takes the colours as they are.
    exposed(this.renderer, MIRROR, () => this.renderer.render(this.scene, this.camera));
  }

  /** It takes as much space as the window does, and most of the time nobody needs it. */
  free(): void {
    this.map?.dispose();
    this.sheet.map = this.map = null;
    this.good = false;
  }
}
