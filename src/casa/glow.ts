import * as THREE from 'three';
import { Bright } from './bright';
import type { Vec } from './plan';
import { lettering } from './shell';

/** Something round that gets thinner towards its edge. */
const round = (size: number, stops: [at: number, much: number][]) => lettering(size, size, (g) => {
  const half = size / 2;
  const it = g.createRadialGradient(half, half, 0, half, half, half);
  for (const [at, a] of stops) it.addColorStop(at, `rgb(255 255 255 / ${a})`);
  g.fillStyle = it;
  g.fillRect(0, 0, size, size);
});
let halo: THREE.Texture | undefined;
let shade: THREE.Texture | undefined;
/** What there is around a lamp in the dark. */
export const haloed = (): THREE.Texture => (halo ??= round(128, [[0, 1], [0.12, 0.55], [0.3, 0.2], [0.6, 0.05], [1, 0]]));
/** What lies under something small, when the light comes from above. */
export const shaded = (): THREE.Texture => (shade ??= round(64, [[0, 1], [0.35, 0.86], [0.6, 0.42], [0.82, 0.1], [1, 0]]));
/** What it is drawn on. It turns towards whoever looks at it. */
const SQUARE = new THREE.PlaneGeometry();

/** What the eye adds around lights in the dark, for a group of lamps that go on and off together. */
export class Glow {
  private material: Bright;

  constructor(private scene: THREE.Object3D) {
    this.material = new Bright({ map: haloed(), faces: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  }

  get colour(): THREE.Color {
    return this.material.color;
  }

  add(at: Vec, size: number): THREE.Object3D {
    const it = new THREE.Mesh(SQUARE, this.material);
    it.position.set(...at);
    it.scale.setScalar(size);
    this.scene.add(it);
    return it;
  }
}

/** What light looks like in a globe of white glass. */
export function frosted(): THREE.CanvasTexture {
  return lettering(64, 128, (g) => {
    const glow = g.createLinearGradient(0, 0, 0, 128);
    for (const [at, c] of [[0, '#a8a8a8'], [0.3, '#e2e2e2'], [0.55, '#ffffff'], [0.82, '#e8e8e8'], [1, '#b4b4b4']] as const) glow.addColorStop(at, c);
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 128);
  });
}

/** A name in gold leaf on wood: bright where it faces the light, dark below. */
export function gilded(wide: number, high: number, text: string, size: number, spacing = 0): THREE.CanvasTexture {
  return lettering(wide, high, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `500 ${size}px "EB Garamond Variable", Garamond, serif`;
    g.letterSpacing = `${spacing}px`;
    const y = high * 0.5 + size * 0.31;
    const edge = size * 0.016;
    const lay = (paint: string | CanvasGradient, dx: number, dy: number) => {
      g.fillStyle = paint;
      g.fillText(text, wide / 2 + spacing / 2 + dx, y + dy);
    };
    g.filter = `blur(${edge * 1.6}px)`;
    lay('rgb(16 6 2 / .75)', edge * 0.6, edge * 2.4);
    g.filter = 'none';
    lay('#6f4313', edge * 0.5, edge);
    lay('#fff0b8', -edge * 0.4, -edge * 0.7);
    const gold = g.createLinearGradient(0, y - size * 0.75, 0, y + size * 0.2);
    for (const [at, c] of [[0, '#f0cd7c'], [0.45, '#d9a94e'], [0.55, '#c08c35'], [1, '#e2b75f']] as const) gold.addColorStop(at, c);
    lay(gold, 0, 0);
  });
}
