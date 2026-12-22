import * as THREE from 'three';
import { SHEET, type Plan } from './plan';

/**
 * Everything in a room is white card, and all of it is lit the same way: by the light measured
 * beforehand (`scripts/bake.ts`), plus the sun, which moves and so has to be worked out as it goes.
 */

const colour = (r = 0, g = r, b = r) => ({ value: new THREE.Color(r, g, b) });

/** One set of numbers for every material in a room, so the time of day changes in one place. */
const airOf = (even: Even) => ({
  uSheet: { value: null as THREE.Texture | null },
  uGrain: { value: null as THREE.Texture | null },
  uSky: colour(1),
  uLamps: colour(),
  uDesk: colour(),
  uTv: colour(),
  /** Towards the sun. */
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  /** The patch of sun, which lights the room around it. */
  uPatch: { value: new THREE.Vector3() },
  uPatchFace: { value: new THREE.Vector3(0, 1, 0) },
  uPatchGlow: colour(),
  uEven: { value: new THREE.Vector4(...even.map((e) => e * 2)) },
});
export type Air = ReturnType<typeof airOf>;

/**
 * For each of the four kinds of light. Below 1 brings dark corners up, the way eyes do once they
 * are used to a room. Above 1 does the opposite, which makes the night: what is lit glows and the
 * middle of the room stays dark.
 */
export type Even = readonly [sky: number, lamps: number, desk: number, set: number];

/** The hole in the roof the sun comes through. */
export interface Opening {
  /** GLSL for how far the point `q` (x and z) is outside of it, in metres. Negative inside. */
  outside: string;
  /** Square metres. */
  area: number;
}

let grains: THREE.DataTexture | null = null;
function grain(): THREE.DataTexture {
  if (grains) return grains;
  const size = 128;
  const px = new Uint8Array(size * size * 4);
  let s = 11;
  for (let i = 0; i < px.length; i += 4) {
    s = (s * 48271) % 2147483647;
    px[i] = px[i + 1] = px[i + 2] = 128 + ((s % 255) - 127) * 0.5;
    px[i + 3] = 255;
  }
  const t = new THREE.DataTexture(px, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return (grains = t);
}

const lightIn = (top: number, { outside, area }: Opening) => /* glsl */ `
uniform sampler2D uSheet, uGrain;
uniform vec4 uEven;
uniform vec3 uSky, uLamps, uDesk, uTv, uSun, uPatch, uPatchFace, uPatchGlow;
varying vec3 vWorld;
varying vec2 vSheet;
varying float vCave;

/** 1 where the sun comes through the roof, 0 where it does not, soft in between. */
float throughRoof(vec3 p) {
  if (uSun.y < .005) return 0.;
  float t = (${top.toFixed(3)} - p.y) / uSun.y;
  vec2 q = p.xz + uSun.xz * t;
  float soft = .015 + t * .011;
  return t < 0. ? 0. : 1. - smoothstep(-soft, soft, ${outside});
}

/** What the sunlit patch gives back to the rest of the room. */
vec3 fromPatch(vec3 p, vec3 n) {
  vec3 v = uPatch - p;
  float d = dot(v, v);
  v /= sqrt(d);
  const float A = ${area.toFixed(2)};
  return uPatchGlow * (.12 + max(0., dot(n, v)) * (.25 + .75 * max(0., -dot(v, uPatchFace)))) * A / (3.1416 * d + A);
}
`;

export interface Paper {
  colour?: THREE.ColorRepresentation;
  map?: THREE.Texture;
  /** Light at one point, for things that are not in the plan. Without it, the sheet of light is used. */
  probe?: number[][];
  /** Scored lines, for the floor. */
  floor?: boolean;
  /** Books with a colour of their own: each copy has an `ink`, how far up it is printed and how strongly. */
  ink?: boolean;
  /** Each copy has a `tile`, its own part of the picture. */
  tiles?: boolean;
  /** Printed on one side of a plane and still blank on the other: x, y, z and how far along. */
  printed?: { value: THREE.Vector4 };
  /** Lit by itself, for lampshades and letters. */
  emissive?: THREE.ColorRepresentation;
  more?: THREE.MeshLambertMaterialParameters;
}

/** The material of one room: `air` is the light in it, and `paper` makes card that is lit by it. */
export function cardboard(name: string, plan: Plan, opening: Opening, even: Even): { air: Air; paper: (options?: Paper) => THREE.MeshLambertMaterial } {
  const air = airOf(even);
  air.uGrain.value = grain();
  const glsl = lightIn(plan.walls.top, opening);

  /**
   * White card, or card of another colour.
   *
   * Geometry lit by the sheet needs two attributes: `sheet`, its place in the sheet of light, and
   * `cave`, how much of that light reaches it. For books the first is per copy: a corner and a size.
   */
  function paper({ colour: c = '#ffffff', map, probe, floor, ink, tiles, printed, emissive, more }: Paper = {}): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({ color: c, map: map ?? null, dithering: true, ...more });
    if (emissive !== undefined) material.emissive.set(emissive);
    const own = probe ? { uProbe: { value: probe.map((v) => new THREE.Vector4(...(v as [number, number, number, number]))) } } : {};
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, air, own, printed ? { uPrinted: printed } : {});
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
varying vec3 vWorld;
varying vec2 vSheet;
varying float vCave;
  ${probe ? '' : `#ifdef USE_INSTANCING
attribute vec4 sheet;
#else
attribute vec2 sheet;
attribute float cave;
#endif`}${ink ? '\nattribute vec2 ink;\nvarying vec3 vInk;' : ''}${tiles ? '\nattribute vec4 tile;' : ''}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>${tiles ? '\nvMapUv = tile.xy + tile.zw * uv;' : ''}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
vec4 worldly = vec4(transformed, 1.);
#ifdef USE_INSTANCING
  worldly = instanceMatrix * worldly;
#endif
vWorld = (modelMatrix * worldly).xyz;
  ${probe ? 'vSheet = vec2(0.); vCave = 1.;' : `#ifdef USE_INSTANCING
vSheet = sheet.xy + sheet.zw * vec2(position.x + .5, position.y);
// Light comes from the front, so the round of a spine is darker to the sides, and so is all that is behind it.
vCave = normal.z > .5 ? 1. - (1. - normal.z) * 1.9 - normal.x * .07 : (normal.y > .5 ? .8 : .55) * (.35 + .65 * (position.z + 1.));
#else
vSheet = sheet;
vCave = cave;
#endif`}${ink ? '\nvInk = vec3(ink, position.y);' : ''}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${glsl}${probe ? 'uniform vec4 uProbe[6];' : ''}${ink ? 'varying vec3 vInk;' : ''}${printed ? 'uniform vec4 uPrinted;' : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>${printed ? '\ndiffuseColor.rgb = mix(vec3(.9), diffuseColor.rgb, smoothstep(0., .02, uPrinted.w - dot(vWorld, uPrinted.xyz)));' : ''}${ink ? '\ndiffuseColor.rgb = mix(vec3(.9), diffuseColor.rgb, vInk.y * smoothstep(0., .03, vInk.x * 1.04 - vInk.z));' : ''}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
vec3 facing = inverseTransformDirection(normal, viewMatrix);
  ${probe
      ? `vec3 share = facing * facing;
vec4 baked = share.x * uProbe[facing.x < 0. ? 0 : 1] + share.y * uProbe[facing.y < 0. ? 2 : 3] + share.z * uProbe[facing.z < 0. ? 4 : 5];`
      : `vec3 most = texture2D(uSheet, vSheet).rgb;
vec4 baked = pow(vec4(most, texture2D(uSheet, vSheet + vec2(0., .5)).r), uEven);`}
vec3 settled = (baked.r * uSky + baked.g * uLamps + baked.b * uDesk + baked.a * uTv + fromPatch(vWorld, facing)) * vCave;
float speck = texture2D(uGrain, vec2(vWorld.x + vWorld.z * 1.31, vWorld.y + vWorld.z * .73) * 3.1).r - .5;
float skin = 1. + speck * .1;
  ${floor ? `vec2 tile = abs(fract(vWorld.xz / 1.6 + .5) - .5) * 1.6;
vec2 thin = fwidth(vWorld.xz) * .75 + .004;
vec2 cut = 1. - smoothstep(thin * .4, thin * 1.6, tile);
skin *= 1. - .16 * max(cut.x, cut.y) * min(1., .02 / max(thin.x, thin.y));` : ''}
reflectedLight.directDiffuse *= throughRoof(vWorld) * skin;
reflectedLight.indirectDiffuse += diffuseColor.rgb * settled * skin;`);
    };
    material.customProgramCacheKey = () => `paper ${name} ${probe ? 'P' : ''}${floor ? 'F' : ''}${ink ? 'I' : ''}${tiles ? 'T' : ''}${printed ? 'R' : ''}`;
    return material;
  }

  return { air, paper };
}

export { SHEET };
