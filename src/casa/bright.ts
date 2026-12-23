import * as THREE from 'three';
import { SCREEN } from './screen';
import { COPIES, Shared } from './shared';

/** Whatever does not care how the light is in a room: lamps, the sky, letters on a screen, and what the eye adds around a lamp in the dark. */

const TEXT = {
  vertexShader: /* glsl */ `
precision highp float;
uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix;
uniform mat3 uTurn;
uniform bool uFaces, uTinted;
in vec3 position, tint;
in vec2 uv;
out vec3 vTint;
out vec2 vMap;
${COPIES}
void main() {
  vTint = uTinted ? tint : vec3(1.);
  vMap = (uTurn * vec3(uv, 1.)).xy;
  vec4 p = vec4(position, 1.);
  if (uMany > 0) p = instanceMatrix * p;
  if (uMany > 1) vTint *= instanceColor;
  // Something that always faces the visitor has a place and a size, but no direction.
  p = uFaces ? modelViewMatrix * vec4(0., 0., 0., 1.) + vec4(p.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)), 0., 0.) : modelViewMatrix * p;
  gl_Position = projectionMatrix * p;
}`,
  fragmentShader: /* glsl */ `
precision highp float;
uniform vec3 uColour;
uniform sampler2D uMap;
uniform float uClear;
uniform bool uPainted, uPrint;
in vec3 vTint;
in vec2 vMap;
layout(location = 0) out vec4 made;
${SCREEN}
void main() {
  vec4 it = vec4(uColour * vTint, 1.);
  if (uPainted) it *= texture(uMap, vMap);
  made = vec4(onScreen(it.rgb, !uPrint), uClear < 0. ? 1. : it.a * uClear);
}`,
};

export interface Look extends THREE.MaterialParameters {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  /** It turns towards whoever looks at it. */
  faces?: boolean;
  /** Every corner has a colour of its own, in `tint`. */
  tinted?: boolean;
  /** Its colours are the ones to end up on the screen, as on a page or a television. */
  print?: boolean;
}

export class Bright extends Shared {
  constructor({ color = '#ffffff', map = null, faces = false, tinted = false, print = false, ...more }: Look = {}) {
    super(TEXT, { uFaces: { value: faces }, uTinted: { value: tinted }, uPrint: { value: print }, uPainted: { value: false } }, more);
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
