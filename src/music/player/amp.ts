import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import type { Probe } from '../../casa/probe';
import { cushion, turned } from '../../casa/shapes';
import { decal, lettering } from '../../casa/shell';
import type { Skin } from '../../casa/skins';
import { AMP, CHAMPAGNE, plan, SATIN } from '../plan';
import { made } from '../stuff';
import type { Deck } from './deck';

/** From the middle of its front: the two meters, and the knob for how loud it is. */
export const METERS = [-0.138, -0.028] as const;
const METER = { wide: 0.098, high: 0.066, y: 0.002 } as const;
export const VOLUME = { x: 0.138, y: 0, r: 0.0285, deep: 0.024 } as const;
const [SOURCE, JEWEL] = [{ x: 0.062, y: -0.0225, r: 0.0105 }, { x: 0.062, y: 0.029 }] as const;
/** How far the knob turns to each side, in radians, and the needles. */
const [ROUND, SWING] = [2.35, 0.78];
const EBONY: Skin = { colour: '#191412', grain: 'mottled', depth: 0.08, gloss: 0.6 };

const FINE = 4000;
const [WIDE, HIGH] = [AMP.wide - 0.026, AMP.high - 0.026];
const GARAMOND = '"EB Garamond Variable", Georgia, serif';

/** What is printed on the front. In metres from its middle, with y going down, as it does on paper. */
const print = () => lettering(WIDE * FINE, HIGH * FINE, (g) => {
  g.fillStyle = '#fff';
  g.fillRect(0, 0, WIDE * FINE, HIGH * FINE);
  g.scale(FINE, FINE);
  g.translate(WIDE / 2, HIGH / 2);
  g.fillStyle = g.strokeStyle = '#33241a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const text = (t: string, x: number, y: number, size: number, style = '600') => {
    g.save();
    g.translate(x, y);
    g.scale(size / 100, size / 100);
    g.font = `${style} 100px ${GARAMOND}`;
    g.fillText(t, 0, 0);
    g.restore();
  };
  // Eleven marks around the knob, from nothing to all of it.
  for (let k = 0; k <= 40; k++) {
    const a = -ROUND + (k / 40) * ROUND * 2;
    const [from, to] = [VOLUME.r + 0.0045, VOLUME.r + (k % 4 ? 0.0072 : 0.0092)];
    g.lineWidth = k % 4 ? 0.0004 : 0.0007;
    g.beginPath();
    g.moveTo(VOLUME.x + Math.sin(a) * from, VOLUME.y - Math.cos(a) * from);
    g.lineTo(VOLUME.x + Math.sin(a) * to, VOLUME.y - Math.cos(a) * to);
    g.stroke();
    if (k % 8 === 0) text(String(k / 4), VOLUME.x + Math.sin(a) * (to + 0.0052), VOLUME.y - Math.cos(a) * (to + 0.0052), 0.0066);
  }
  text('volume', VOLUME.x, VOLUME.y + VOLUME.r + 0.0135, 0.0085, 'italic 500');
  text('phono', SOURCE.x, -SOURCE.y + 0.0185, 0.0075, 'italic 500');
  // It gets darker towards what stands out.
  for (const [x, y, r] of [[VOLUME.x, VOLUME.y, VOLUME.r], [SOURCE.x, -SOURCE.y, SOURCE.r], [JEWEL.x, -JEWEL.y, 0.0062]] as const) {
    const shade = g.createRadialGradient(x, y + r * 0.12, r * 0.8, x, y + r * 0.18, r * 1.28 + 0.002);
    shade.addColorStop(0, 'rgb(40 26 16 / 0.8)');
    shade.addColorStop(1, 'rgb(40 26 16 / 0)');
    g.fillStyle = shade;
    g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  }
});

/** What the needles are lying on. The scale is the one every studio used: the thick part is where it gets too loud. */
const MARKS = [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3] as const;
/** How far a needle swings for so many decibels, from 0 to 1. */
const share = (db: number) => Math.min(1.06, Math.max(0, 10 ** (db / 20) / 10 ** (3 / 20)));
const PIVOT = -0.036;
const face = () => lettering(METER.wide * 8000, METER.high * 8000, (g) => {
  g.fillStyle = '#f7e6bd';
  g.fillRect(0, 0, METER.wide * 8000, METER.high * 8000);
  g.scale(8000, 8000);
  g.translate(METER.wide / 2, METER.high / 2);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const at = (db: number, r: number): [number, number] => {
    const a = (share(db) * 2 - 1) * SWING;
    return [Math.sin(a) * r, -PIVOT - Math.cos(a) * r];
  };
  const R = 0.0525;
  for (const [from, to, colour, wide] of [[-40, 0, '#2a1c12', 0.0005], [0, 3, '#9d2a1c', 0.0021]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.beginPath();
    for (let k = 0; k <= 30; k++) g.lineTo(...at(from + ((to - from) * k) / 30, R));
    g.stroke();
  }
  for (const db of MARKS) {
    g.strokeStyle = g.fillStyle = db > 0 ? '#9d2a1c' : '#2a1c12';
    g.lineWidth = 0.0006;
    g.beginPath();
    g.moveTo(...at(db, R));
    g.lineTo(...at(db, R + 0.0034));
    g.stroke();
    if (db === -2 || db === -1 || db === 1 || db === 2) continue;
    const [x, y] = at(db, R + 0.0072);
    g.save();
    g.translate(x, y);
    g.scale(0.000054, 0.000054);
    g.font = `600 100px ${GARAMOND}`;
    g.fillText(String(Math.abs(db)), 0, 0);
    g.restore();
  }
  g.fillStyle = '#2a1c12';
  g.save();
  g.translate(0, 0.0015);
  g.scale(0.00011, 0.00011);
  g.font = `600 100px ${GARAMOND}`;
  g.fillText('VU', 0, 0);
  g.restore();
});

/** A needle on a spring. It takes a third of a second until it is where it should be, and people like that. */
class Hand {
  at = 0;
  private speed = 0;
  step(goal: number, dt: number): boolean {
    for (let left = dt; left > 0; left -= 0.004) {
      const h = Math.min(left, 0.004);
      this.speed += ((goal - this.at) * 260 - this.speed * 26) * h;
      this.at += this.speed * h;
    }
    return Math.abs(this.at - goal) > 1e-3 || Math.abs(this.speed) > 1e-2;
  }
}

/** The amplifier behind the player: two needles, one large knob, and a small lamp that says it is on. */
export class Amp {
  readonly group = new THREE.Group();
  private knob: THREE.Object3D;
  private needles: { it: THREE.Object3D; hand: Hand }[];
  private face: THREE.MeshLambertMaterial;
  private jewel: THREE.MeshLambertMaterial;
  /** How warm the lamps behind the meters are, from 0 to 1. */
  private warm = 0;

  constructor(scene: THREE.Scene, lit: Probe) {
    const { group } = this;
    group.position.set(AMP.x, AMP.y + AMP.high / 2, AMP.z);
    scene.add(group);
    const front = plan.boxes.findIndex((b) => b.tag === 'front');
    const plate = new THREE.Mesh(decal(plan, front, 'Z', [0, 0, 1, 1], 0), made({ skin: CHAMPAGNE, map: print() }));
    plate.receiveShadow = true;
    scene.add(plate);

    const all = made({ lit });
    const scale = face();
    this.face = made({ map: scale, lit, more: { emissiveMap: scale, emissive: '#000000' } });
    const ink = made({ skin: { colour: '#22150d', grain: 'mottled', depth: 0, gloss: 0.2 }, lit });
    const frame = new Parts();
    for (const x of METERS) {
      const [w, h] = [METER.wide / 2, METER.high / 2];
      for (const [a, b, c, d] of [[-w, h - 0.0045, w, h], [-w, -h, w, -h + 0.0075], [-w, -h, -w + 0.0045, h], [w - 0.0045, -h, w, h]] as const)
        frame.add(cushion(c - a, d - b, 0.009, 0.0016, 2).translate(x + (a + c) / 2, METER.y + (b + d) / 2, 0.003), EBONY, c - a > d - b ? 0 : 1);
    }
    frame.add(turned([[0.0064, 0], [0.0064, 0.002], [0.0052, 0.0034], [0.0046, 0.003]], 20).rotateX(Math.PI / 2).translate(JEWEL.x, JEWEL.y, 0), 'brass');
    frame.add(turned([[SOURCE.r, 0], [SOURCE.r, 0.0115], [SOURCE.r - 0.0012, 0.013], [0, 0.0132]], 26).rotateX(Math.PI / 2).translate(SOURCE.x, SOURCE.y, 0), SATIN);
    frame.box([SOURCE.x - 0.0006, SOURCE.y + 0.001, 0.0131], [SOURCE.x + 0.0006, SOURCE.y + SOURCE.r - 0.001, 0.0135], EBONY);
    group.add(frame.mesh(all));

    this.needles = METERS.map((x) => {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(METER.wide - 0.004, METER.high - 0.004), this.face);
      card.position.set(x, METER.y, 0.0012);
      const it = new THREE.Group();
      it.add(new THREE.Mesh(new THREE.BoxGeometry(0.0008, 0.0545, 0.0003).translate(0, 0.0545 / 2, 0), ink));
      it.position.set(x, METER.y + PIVOT, 0.0036);
      group.add(card, it);
      return { it, hand: new Hand() };
    });
    // Behind the lower edge of the frame is where the needles begin, and nobody should see that.
    this.jewel = made({ skin: { colour: '#5e0f0c', grain: 'mottled', depth: 0, gloss: 0.9 }, lit });
    const stone = new THREE.Mesh(new THREE.SphereGeometry(0.0047, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed().rotateX(Math.PI / 2).translate(JEWEL.x, JEWEL.y, 0.0016), this.jewel);
    stone.geometry.computeVertexNormals();
    group.add(stone);

    // The knob has small ribs all the way around, for wet fingers.
    const ribs = 60;
    const outline = new THREE.Shape(Array.from({ length: ribs * 2 }, (_, i) => {
      const [a, r] = [(i / ribs) * Math.PI, VOLUME.r - (i % 2) * 0.0007];
      return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    }));
    const side = new THREE.ExtrudeGeometry(outline, { depth: VOLUME.deep - 0.006, bevelEnabled: false }).translate(0, 0, 0.003);
    side.setIndex(Array.from({ length: side.attributes.position!.count }, (_, i) => i));
    const knob = (this.knob = new Parts()
      .add(turned([[VOLUME.r + 0.0012, 0], [VOLUME.r + 0.0012, 0.0022], [VOLUME.r, 0.0032]], 48).rotateX(Math.PI / 2), SATIN)
      .add(side, SATIN, 2)
      .add(turned([[VOLUME.r - 0.0001, VOLUME.deep - 0.0034], [VOLUME.r - 0.0016, VOLUME.deep - 0.0008], [VOLUME.r - 0.0035, VOLUME.deep], [VOLUME.r - 0.006, VOLUME.deep - 0.0006], [0, VOLUME.deep - 0.0012]], 56).rotateX(Math.PI / 2), SATIN)
      .box([-0.0009, VOLUME.r * 0.42, VOLUME.deep - 0.0014], [0.0009, VOLUME.r - 0.004, VOLUME.deep - 0.0002], EBONY, 1)
      .mesh(all));
    knob.position.set(VOLUME.x, VOLUME.y, 0);
    group.add(knob);
  }

  /** Moves everything along. True while there is something to see. */
  set(deck: Deck, dt: number, night: number): boolean {
    this.knob.rotation.z = -(deck.volume * 2 - 1) * ROUND;
    const on = deck.busy;
    const was = this.warm;
    // Lamps with a wire in them take a moment, and even longer until they are cold again.
    this.warm += ((on ? 1 : 0) - this.warm) * (1 - Math.exp(-dt * (on ? 3.4 : 1.5)));
    if (Math.abs((on ? 1 : 0) - this.warm) < 0.004) this.warm = on ? 1 : 0;
    const much = this.warm ** 1.6;
    this.face.emissive.setRGB(1.0, 0.62, 0.27).multiplyScalar(much * (0.42 + 0.34 * night));
    this.jewel.emissive.setRGB(1.6, 0.16, 0.06).multiplyScalar(this.warm);
    let moves = Math.abs(was - this.warm) > 0;
    this.needles.forEach(({ it, hand }, i) => {
      const loud = deck.loud[i as 0 | 1] * deck.volume ** 2;
      // 0 on the scale is about as loud as most of the music gets with the knob at seven.
      if (hand.step(share(20 * Math.log10(Math.max(1e-5, loud)) + 21), dt)) moves = true;
      it.rotation.z = -(Math.min(1.03, hand.at) * 2 - 1) * SWING;
    });
    return moves;
  }
}
