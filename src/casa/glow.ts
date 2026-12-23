import * as THREE from 'three';
import type { Vec } from './plan';
import { lettering } from './shell';

const HALO = () => lettering(128, 128, (g) => {
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 1], [0.12, 0.55], [0.3, 0.2], [0.6, 0.05], [1, 0]] as const) glow.addColorStop(at, `rgb(255 255 255 / ${a})`);
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
});
let halo: THREE.Texture | undefined;

/** What the eye adds around lights in the dark, for a group of lamps that go on and off together. */
export class Glow {
  private material: THREE.SpriteMaterial;

  constructor(private scene: THREE.Scene) {
    halo ??= HALO();
    this.material = new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  }

  get colour(): THREE.Color {
    return this.material.color;
  }

  add(at: Vec, size: number): void {
    const it = new THREE.Sprite(this.material);
    it.position.set(...at);
    it.scale.setScalar(size);
    this.scene.add(it);
  }
}

/** A name in gold leaf on wood, between two carved branches: bright where it faces the light, dark below. */
export function gilded(wide: number, high: number, text: string, size: number, spacing = 0, branches = true): THREE.CanvasTexture {
  return lettering(wide, high, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `500 ${size}px "EB Garamond Variable", Garamond, serif`;
    g.letterSpacing = `${spacing}px`;
    const y = high * 0.5 + size * 0.31;
    const half = g.measureText(text).width / 2;
    const reach = wide / 2 - half - size * 0.62;
    const branch = new Path2D();
    // One stem that curls up at the end, with a leaf to either side every so often.
    const stem = (t: number) => [t * reach, Math.sin(t * 7.4) * size * 0.13 * (1 - t * 0.3)] as const;
    for (let i = 0; i < 9; i++) {
      const t = 0.05 + i * 0.105;
      const [a, b] = stem(t);
      const [c, d] = stem(t + 0.01);
      const way = Math.atan2(d - b, c - a);
      const long = size * (0.36 - i * 0.017);
      for (const s of [-1, 1]) {
        const at = (l: number, w: number): [number, number] => {
          const turn = way + s * 0.72;
          return [a + (Math.cos(turn) * l - Math.sin(turn) * w * s) * long, b + (Math.sin(turn) * l + Math.cos(turn) * w * s) * long];
        };
        branch.moveTo(a, b);
        branch.bezierCurveTo(...at(0.25, 0.3), ...at(0.7, 0.28), ...at(1, 0.02));
        branch.bezierCurveTo(...at(0.72, -0.06), ...at(0.3, -0.12), a, b);
      }
    }
    for (let i = 0; i <= 60; i++) {
      const [a, b] = stem(i / 60);
      const r = size * (0.02 + 0.012 * (1 - i / 60));
      branch.moveTo(a + r, b);
      branch.arc(a, b, r, 0, 7);
    }
    const [ex, ey] = stem(1);
    for (const [r, a] of [[0.07, 0], [0.045, 1.2], [0.045, -1.2]] as const) {
      branch.moveTo(ex + size * (Math.cos(a) * 0.09 + r), ey + size * Math.sin(a) * 0.09);
      branch.arc(ex + size * Math.cos(a) * 0.09, ey + size * Math.sin(a) * 0.09, size * r, 0, 7);
    }

    const edge = size * 0.016;
    const lay = (paint: string | CanvasGradient, dx: number, dy: number) => {
      g.fillStyle = paint;
      g.fillText(text, wide / 2 + spacing / 2 + dx, y + dy);
      for (const s of branches ? [-1, 1] : []) {
        g.save();
        g.translate(wide / 2 + s * (half + size * 0.34) + dx, high / 2 + dy);
        g.scale(s, 1);
        g.fill(branch);
        g.restore();
      }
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
