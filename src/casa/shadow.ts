import * as THREE from 'three';
import { COPIES, type Text } from './shared';

/** Shadows: how something throws one, and how something else catches it. */

/* Throwing them --------------------------------------------------------------------------------- */

const FLAT: Text = {
  vertexShader: /* glsl */ `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position;
#ifdef CUT
uniform mat3 uTurn;
in vec2 uv;
out vec2 vMap;
#endif
${COPIES}
void main() {
  vec4 p = vec4(position, 1.);
  if (uMany > 0) p = instanceMatrix * p;
  gl_Position = projectionMatrix * (modelViewMatrix * p);
#ifdef CUT
  vMap = (uTurn * vec3(uv, 1.)).xy;
#endif
}`,
  fragmentShader: /* glsl */ `
precision highp float;
#ifdef CUT
uniform sampler2D uMap;
in vec2 vMap;
#endif
layout(location = 0) out vec4 made;
void main() {
#ifdef CUT
  if (texture(uMap, vMap).a < .5) discard;
#endif
  made = vec4(1.);
}`,
};
function flat(uMany: number, map?: THREE.Texture): THREE.RawShaderMaterial {
  const it = new THREE.RawShaderMaterial({ ...FLAT, glslVersion: THREE.GLSL3, uniforms: { uMany: { value: uMany } } });
  it.index0AttributeName = 'position';
  if (map) {
    it.defines = { CUT: '' };
    Object.assign(it.uniforms, { uMap: { value: map }, uTurn: { value: map.matrix } });
  }
  return it;
}
/** For one thing, and for many copies of it. */
const [ONE, MANY] = [flat(0), flat(1)];

/**
 * Has something throw a shadow. If it is only told to, three.js makes a shader of its own for that, and somebody has
 * to wait for it. `cut` is for a sheet of paper with a shape cut out of it: a picture that is clear all around it.
 */
export function casts<T extends THREE.Object3D>(it: T, cut?: THREE.Texture): T {
  it.castShadow = true;
  it.customDepthMaterial ??= cut ? flat(0, cut) : it instanceof THREE.InstancedMesh ? MANY : ONE;
  return it;
}

/** Has something throw a shadow, and catch those of others. */
export function solid<T extends THREE.Object3D>(it: T, cut?: THREE.Texture): T {
  it.receiveShadow = true;
  return casts(it, cut);
}

/* Catching them --------------------------------------------------------------------------------- */

/** The shadow the sun throws. three.js only has it once it has drawn it for the first time. */
class Shadow {
  sun?: THREE.DirectionalLight;
  get value(): THREE.Texture | null {
    return this.sun?.shadow.map?.depthTexture ?? null;
  }
}

/** The numbers `SHADOW` needs. */
export const caught = () => ({
  uShadow: new Shadow(),
  uShadowFrom: { value: new THREE.Matrix4() },
  /** How far off things are held so that they do not throw a shadow on themselves, twice, and how soft its edge is. */
  uShadowHow: { value: new THREE.Vector3() },
});

/** Says whose shadow it is. */
export function follow({ uShadow, uShadowFrom, uShadowHow }: ReturnType<typeof caught>, sun: THREE.DirectionalLight): void {
  const { shadow } = sun;
  uShadow.sun = sun;
  uShadowFrom.value = shadow.matrix;
  uShadowHow.value.set(shadow.bias, shadow.normalBias, shadow.radius / shadow.mapSize.x);
}

/** Five spots around another one, evenly spread: the seeds of a sunflower. */
const AROUND = Array.from({ length: 5 }, (_, i) => [Math.cos(i * 2.399963229728653), Math.sin(i * 2.399963229728653)].map((v) => (v * Math.sqrt((i + 0.5) / 5)).toFixed(6)));

export const SHADOW = /* glsl */ `
precision highp sampler2DShadow;
const vec2 AROUND[5] = vec2[5](${AROUND.map((v) => `vec2(${v.join(', ')})`).join(', ')});
uniform sampler2DShadow uShadow;
uniform mat4 uShadowFrom;
uniform vec3 uShadowHow;
/** 1 in the light, and 0 behind something. The same soft edge as in three.js: five looks around the spot, turned for every pixel. */
float shadow(vec3 p, vec3 face) {
  vec4 s = uShadowFrom * vec4(p + face * uShadowHow.y, 1.);
  s.xyz /= s.w;
  s.z += uShadowHow.x;
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283185307, sum = 0.;
  vec2 way = vec2(cos(a), sin(a)) * uShadowHow.z;
  mat2 turn = mat2(way, -way.y, way.x);
  for (int i = 0; i < 5; i++) sum += textureLod(uShadow, vec3(s.xy + turn * AROUND[i], s.z), 0.);
  return sum * .2;
}
`;
