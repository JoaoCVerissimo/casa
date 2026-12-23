import * as THREE from 'three';
import { SCREEN } from '../../casa/screen';
import { caught, follow, SHADOW } from '../../casa/shadow';
import { Shared } from '../../casa/shared';

/**
 * How the pop-up book is lit. It is paper, in a light of its own: a sun, the sky, whatever comes back from the
 * table, and on one page a spotlight. The book lies on the table from the start, so everybody has to wait for
 * this, and that is why all of it is one shader.
 */

/** The light on every sheet of it. */
export const lamps = (sun: THREE.DirectionalLight) => {
  const all = {
    ...caught(),
    /** Towards the sun, and the colour it has. */
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSunlight: { value: new THREE.Color(0, 0, 0) },
    /** What comes from above, and from below. */
    uAbove: { value: new THREE.Color(0, 0, 0) },
    uBelow: { value: new THREE.Color(0, 0, 0) },
    /** Where the spotlight hangs, where from there its light comes from, and its colour. */
    uSpot: { value: new THREE.Vector3() },
    uSpotFrom: { value: new THREE.Vector3(0, 1, 0) },
    uSpotlight: { value: new THREE.Color(0, 0, 0) },
  };
  follow(all, sun);
  return all;
};

/** How wide the spotlight is, in radians, and how far it gets. */
const [CONE, FAR] = [0.32, 20];

const TEXT = {
  vertexShader: /* glsl */ `
precision highp float;
uniform mat4 modelMatrix, modelViewMatrix, viewMatrix, projectionMatrix;
uniform mat3 normalMatrix, uTurn;
in vec3 position, normal;
in vec2 uv;
out vec3 vWorld, vFace;
out vec2 vMap;
void main() {
  gl_Position = projectionMatrix * (modelViewMatrix * vec4(position, 1.));
  vWorld = (modelMatrix * vec4(position, 1.)).xyz;
  vFace = normalize((vec4(normalMatrix * normal, 0.) * viewMatrix).xyz);
  vMap = (uTurn * vec3(uv, 1.)).xy;
}`,
  fragmentShader: /* glsl */ `
precision highp float;
uniform bool receiveShadow, uPainted, uCut, uBare;
uniform float uClear, uShines;
uniform vec3 uColour, uSun, uSunlight, uAbove, uBelow, uSpot, uSpotFrom, uSpotlight;
uniform sampler2D uMap;
in vec3 vWorld, vFace;
in vec2 vMap;
layout(location = 0) out vec4 made;
${SCREEN}
${SHADOW}
void main() {
  vec3 face = normalize(vFace);
  float lit = receiveShadow ? shadow(vWorld, face) : 1.;
  if (uBare) {
    made = vec4(0., 0., 0., uClear * (1. - lit));
    return;
  }
  vec4 paint = vec4(uColour, 1.);
  vec3 glow = vec3(0.);
  if (uPainted) {
    vec4 it = texture(uMap, vMap);
    paint *= it;
    glow = it.rgb * uShines;
  }
  float whole = 1.;
  if (uCut) {
    // Cards have two sides, and an edge that is neither there nor gone.
    if (!gl_FrontFacing) face = -face;
    whole = smoothstep(.5, .5 + fwidth(paint.a), paint.a);
    if (whole == 0.) discard;
  }
  vec3 light = mix(uBelow, uAbove, .5 + .5 * face.y) + uSunlight * max(0., dot(face, uSun)) * lit;
  vec3 up = uSpot - vWorld;
  float far = length(up), thin = far / ${FAR.toFixed(1)};
  up /= far;
  thin = clamp(1. - thin * thin * thin * thin, 0., 1.);
  light += uSpotlight * smoothstep(${Math.cos(CONE).toFixed(7)}, ${Math.cos(CONE / 2).toFixed(7)}, dot(up, uSpotFrom)) * max(0., dot(face, up)) * thin * thin;
  made = vec4(onScreen(paint.rgb * light / 3.14159265 + glow, true), whole);
}`,
};

export class Paper extends Shared {
  /** `cut` is for a card with a shape cut out of it, and `shines` for how much light it has by itself. `bare` is nothing but the shadow on it. */
  constructor(light: ReturnType<typeof lamps>, { color = '#ffffff', map = null, cut = false, shines = 0, bare = false, ...more }: THREE.MaterialParameters & { color?: THREE.ColorRepresentation; map?: THREE.Texture | null; cut?: boolean; shines?: number; bare?: boolean } = {}) {
    super(TEXT, { ...light, uCut: { value: cut }, uShines: { value: shines }, uBare: { value: bare }, uPainted: { value: false } }, {
      ...(cut && { side: THREE.DoubleSide, alphaToCoverage: true }),
      ...(bare && { transparent: true }),
      ...more,
    });
    this.color.set(color);
    this.map = map;
  }

  override get map(): THREE.Texture | null {
    return super.map;
  }
  override set map(it: THREE.Texture | null) {
    super.map = it;
    this.uniforms.uPainted!.value = !!it;
  }
}
