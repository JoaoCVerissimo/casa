import * as THREE from 'three';

/**
 * Materials that share a shader. three.js likes to make another one for every small difference: with a picture
 * or without, one thing or many, seen from one side or from both. A computer that meets a shader for the first
 * time needs up to a second to translate it, so here all of that is a number, and there are only a few shaders in
 * the whole house. A new room does not need any new ones.
 */

/** What both halves of a shader say. */
export interface Text {
  vertexShader: string;
  fragmentShader: string;
}

/** What the first half needs to know about one thing or many copies of it. */
export const COPIES = /* glsl */ `
uniform int uMany;
in mat4 instanceMatrix;
in vec3 instanceColor;
`;

/** Several draws, one material: this is what can be different from one thing to the next. */
const numbers = () => ({
  uColour: { value: new THREE.Color() },
  uMap: { value: null as THREE.Texture | null },
  /** How the picture is laid over it. */
  uTurn: { value: new THREE.Matrix3() },
  /** How much of it is there, for something one can see through. Everything else has -1. */
  uClear: { value: -1 },
  /** 0 is for one thing, 1 for many copies of it, and 2 if each of them has a colour of its own. */
  uMany: { value: 0 },
});

export class Shared extends THREE.RawShaderMaterial {
  private own: ReturnType<typeof numbers>;

  constructor(text: Text, uniforms: Record<string, THREE.IUniform>, more: THREE.MaterialParameters = {}) {
    const own = numbers();
    super({ ...text, glslVersion: THREE.GLSL3, uniforms: { ...uniforms, ...own }, ...more });
    this.own = own;
    // Some graphics cards are slow when the first list is one that not everything has.
    this.index0AttributeName = 'position';
  }

  get color(): THREE.Color {
    return this.own.uColour.value;
  }

  get map(): THREE.Texture | null {
    return this.own.uMap.value;
  }
  set map(it: THREE.Texture | null) {
    this.own.uMap.value = it;
  }

  /** three.js asks right before it draws something. */
  override onBeforeRender(_renderer: THREE.WebGLRenderer, _scene: THREE.Scene, _camera: THREE.Camera, _shape: THREE.BufferGeometry, it: THREE.Object3D): void {
    const { uMany, uClear, uMap, uTurn } = this.own;
    const many = it instanceof THREE.InstancedMesh ? (it.instanceColor ? 2 : 1) : 0;
    const clear = this.transparent ? this.opacity : -1;
    // It only looks at the numbers again if somebody tells it to.
    if (uMany.value !== many || uClear.value !== clear) this.uniformsNeedUpdate = true;
    uMany.value = many;
    uClear.value = clear;
    const map = uMap.value;
    if (!map) return;
    if (map.matrixAutoUpdate) map.updateMatrix();
    uTurn.value = map.matrix;
  }
}
