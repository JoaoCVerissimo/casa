import * as THREE from 'three';
import { lettering } from '../../casa/shell';
import { CARD } from './layout';

/** What a card is made of, apart from what is printed on it. */

/** A card with round corners. Its face looks up, or down. */
export function sheet(way: 1 | -1): THREE.BufferGeometry {
  const [w, h, r] = [CARD.wide / 2, CARD.high / 2, 0.0055];
  const outline = new THREE.Shape();
  outline.moveTo(-w + r, -h).lineTo(w - r, -h).absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  outline.lineTo(w, h - r).absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  outline.lineTo(-w + r, h).absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  outline.lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ShapeGeometry(outline, 5);
  const [p, uv] = [g.attributes.position!, g.attributes.uv!];
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARD.wide + 0.5, p.getY(i) / CARD.high + 0.5);
  return g.rotateX(way > 0 ? -Math.PI / 2 : Math.PI / 2);
}

export const rounded = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};
/** The shadow of a card, and the frame around one that matters. */
export const soft = (): THREE.CanvasTexture => lettering(64, 88, (g) => {
  g.filter = 'blur(6px)';
  g.fillStyle = '#ffffff';
  g.fillRect(9, 10, 46, 68);
});
export const frame = (): THREE.CanvasTexture => lettering(128, 176, (g) => {
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  rounded(g, 5, 5, 118, 166, 13);
  g.stroke();
});
