import * as THREE from 'three';
import type { Stuff } from '../../casa/material';
import type { Around, Probe } from '../../casa/probe';
import { casts } from '../../casa/shadow';
import type { Album } from '../records';
import { grooved } from '../special';
import { made } from '../stuff';
import { cut, DISC, radiusAt, secondsAt, type Side } from './groove.ts';

/** How thick a record is, and how much of its edge is round. */
export const THICK = 0.0017;
const ROUND = 0.0011;
const RIM = DISC.edge - ROUND;

/** From the label to the edge, and once around. */
const [OUT, AROUND] = [512, 128];

/** A picture of the groove: how much of it there is at every spot, and how loud it is there. */
function pictureOf(side: Side, seed: number): THREE.DataTexture {
  const data = new Uint8Array(OUT * AROUND * 4);
  const noise = (x: number) => {
    const s = Math.sin(x * 127.1 + seed * 0.37) * 43758.5453;
    return s - Math.floor(s);
  };
  const smooth = (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    return noise(i) + (noise(i + 1) - noise(i)) * f * f * (3 - 2 * f);
  };
  const radius = (i: number) => DISC.label + ((i + 0.5) / OUT) * (RIM - DISC.label);
  const first = side.tracks[0]!;
  for (let i = 0; i < OUT; i++) {
    const r = radius(i);
    const near = secondsAt(side, r);
    for (let k = 0; k < AROUND; k++) {
      // The groove is one long line, so what is next to each other is one turn apart.
      let ahead = k / AROUND - near / side.turn;
      ahead -= Math.round(ahead);
      const at = near + ahead * side.turn;
      const music = r < DISC.first + 2e-4 && side.tracks.some(({ from, to }) => at > from && at < to);
      const loud = 0.3 + 0.32 * smooth(at * 3.7) + 0.38 * smooth(at * 0.31 + 50);
      data.set([music ? 255 : 0, music ? loud * 255 : 0, 0, 255], (k * OUT + i) * 4);
    }
  }
  // Before the first note, between two pieces and after the last one there is only a single line.
  const line = (from: number, to: number) => {
    for (let at = from; at < to; at += side.turn / AROUND) {
      const i = Math.round(((radiusAt(side, at) - DISC.label) / (RIM - DISC.label)) * OUT);
      const k = Math.floor((((at / side.turn) % 1) + 1) * AROUND) % AROUND;
      if (i >= 0 && i < OUT) data.set([200, 130], (k * OUT + i) * 4);
    }
  };
  line(-3, first.from);
  side.tracks.forEach(({ to }, i) => line(to, side.tracks[i + 1]?.from ?? side.out + side.turn));
  const map = new THREE.DataTexture(data, OUT, AROUND);
  map.wrapT = THREE.RepeatWrapping;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

/* The label ----------------------------------------------------------------------------------- */

const SIZE = 640;
const GARAMOND = '"EB Garamond Variable", Georgia, serif';

/** Writes something into the middle of a circle, as large as it goes. */
function write(g: CanvasRenderingContext2D, text: string, y: number, size: number, style = '500'): void {
  const half = Math.sqrt(Math.max(0, (SIZE / 2) ** 2 - (Math.abs(y - SIZE / 2) + size * 0.5) ** 2)) - 40;
  g.font = `${style} ${size}px ${GARAMOND}`;
  const wide = g.measureText(text).width;
  if (wide > half * 2) g.font = `${style} ${(size * half * 2) / wide}px ${GARAMOND}`;
  g.fillText(text, SIZE / 2, y);
}

/** What is printed in the middle of a record. */
export function label(g: CanvasRenderingContext2D, album: Album, side: number): void {
  const c = SIZE / 2;
  g.fillStyle = album.label;
  g.fillRect(0, 0, SIZE, SIZE);
  g.strokeStyle = g.fillStyle = album.ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 2.5;
  for (const r of [c - 15, c - 21]) {
    g.beginPath();
    g.arc(c, c, r, 0, 7);
    g.stroke();
  }
  // A small house, for want of a record company.
  g.lineWidth = 5;
  g.lineJoin = 'round';
  g.beginPath();
  for (const [x, y] of [[-30, 2], [0, -26], [30, 2], [22, 2], [22, 32], [-22, 32], [-22, 2], [-30, 2]] as const) g.lineTo(c + x, 82 + y);
  g.stroke();
  g.fillRect(c - 6, 96, 12, 18);
  write(g, album.title, 172, 52, '600');
  write(g, album.artist, 222, 34, 'italic 400');
  g.font = `600 40px ${GARAMOND}`;
  g.fillText('AB'[side] ?? String(side + 1), 100, c);
  g.font = `500 34px ${GARAMOND}`;
  g.fillText(album.speed === 33 ? '33⅓' : String(album.speed), SIZE - 104, c);
  const tracks = album.sides[side]!;
  const [size, step] = tracks.length > 4 ? [23, 27] : [28, 36];
  tracks.slice(0, 6).forEach(({ title }, i) => write(g, title, 424 + i * step, size, '500'));
  write(g, album.year, 424 + Math.min(6, tracks.length) * step + 14, 25, 'italic 400');
}

/** One record, with everything on it that somebody can see. */
export class Vinyl {
  /** Its middle is halfway through it, and side A looks up. */
  readonly group = new THREE.Group();
  private grooves = [0, 1].map(() => ({ value: null as THREE.Texture | null }));
  private black: Stuff[];
  private labels: { map: THREE.CanvasTexture; g: CanvasRenderingContext2D }[];
  private album: Album | null = null;

  constructor(lit: Around | Probe) {
    const face = new THREE.RingGeometry(DISC.label, RIM, 144, 1).rotateX(-Math.PI / 2).translate(0, THICK / 2, 0);
    const { position, uv } = face.attributes as { position: THREE.BufferAttribute; uv: THREE.BufferAttribute };
    for (let i = 0; i < uv.count; i++) {
      const ring = Math.floor(i / 145);
      uv.setXY(i, Math.hypot(position.getX(i), position.getZ(i)) > (DISC.label + RIM) / 2 ? 1 : 0, (i - ring * 145) / 144);
    }
    const edge = new THREE.LatheGeometry([[RIM, -THICK / 2], [RIM + ROUND * 0.7, -THICK * 0.36], [DISC.edge, 0], [RIM + ROUND * 0.7, THICK * 0.36], [RIM, THICK / 2]].map(([r, y]) => new THREE.Vector2(r, y)), 144);
    const middle = new THREE.RingGeometry(DISC.hole, DISC.label + 0.0002, 72, 1).rotateX(-Math.PI / 2).translate(0, THICK / 2 + 0.00012, 0);

    this.labels = [0, 1].map(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      return { map, g: canvas.getContext('2d')! };
    });
    this.black = this.grooves.map((groove) => grooved(lit, groove));
    const rim = made({ skin: { colour: '#0c0b0b', grain: 'mottled', depth: 0, gloss: 0.62 }, lit });
    this.black.push(rim);
    this.group.add(new THREE.Mesh(edge, rim));
    this.labels.forEach(({ map }, side) => {
      const both = new THREE.Group();
      both.add(new THREE.Mesh(face, this.black[side]), new THREE.Mesh(middle, made({ map, lit })));
      both.rotation.x = side * Math.PI;
      this.group.add(both);
    });
    this.group.traverse((m) => {
      m.receiveShadow = true;
      if (m instanceof THREE.Mesh && m.geometry === edge) casts(m);
    });
  }

  /** Turns it into another record. */
  dress(album: Album): void {
    if (album === this.album) return;
    this.album = album;
    for (const it of this.black) it.color.set(album.vinyl);
    this.grooves.forEach((groove, i) => {
      const side = Math.min(i, album.sides.length - 1);
      groove.value?.dispose();
      groove.value = pictureOf(cut(album.sides[side]!.map(({ seconds }) => seconds), album.speed), side + 1 + album.title.length);
      const { map, g } = this.labels[i]!;
      label(g, album, side);
      map.needsUpdate = true;
    });
  }
}
