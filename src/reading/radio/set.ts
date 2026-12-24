import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import { Glow } from '../../casa/glow';
import { ball, bent, sawn, turned } from '../../casa/shapes';
import { lettering } from '../../casa/shell';
import { FRONT, onRadio, RADIO } from '../plan';
import { made, probe } from '../stuff';
import { dial, SCALE, type Station } from './dial';
import { cloth } from './faces';

/** What can be seen of the radio while it plays: the cloth in front of the loudspeaker, the dial, two knobs, and a green eye that listens. */

const { half, spring } = FRONT;
/** How wide the front is at that height: straight at first, then round, up to a blunt tip. It has to be the same as in the plan. */
const arch = (inset: number, many: number): [number, number][] => {
  const top = RADIO.high - spring - inset;
  const side = (k: 1 | -1) => Array.from({ length: many + 1 }, (_, i): [number, number] => {
    const t = ((i / many) * Math.PI) / 2;
    return [k * (half - inset) * Math.cos(t) ** 0.82, spring + top * Math.sin(t) ** 1.08];
  });
  return [...side(1), ...side(-1).reverse().slice(1)];
};
/** How far the knobs can be turned to either side, in radians. */
const TURN = 2.3;
/** How far everything is in front of the wood. */
const OUT = 0.0125;

export class Radio {
  readonly group = new THREE.Group();
  /** From 0 to 1: where the needle is, how loud it is, and how much of a voice there is right now. */
  at = 0;
  loud = 0.9;
  voice = 0;
  on = false;
  private warm = 0;
  private open = 0;
  private needle: THREE.Mesh;
  private knobs: [loud: THREE.Mesh, tune: THREE.Mesh];
  private eye: [THREE.Mesh, THREE.Mesh];
  private face: THREE.CanvasTexture;
  private light: Bright;
  private green = new Bright({ color: '#000000' });
  private glow: Glow;
  private stale = true;

  constructor(small: boolean) {
    const { group } = this;
    group.position.set(...onRadio(0, 0, 0));
    group.rotation.y = RADIO.turn;
    const lit = probe('radio');
    const add = <T extends THREE.Object3D>(it: T, x = 0, y = 0, z = OUT): T => {
      it.position.set(x, y, z);
      group.add(it);
      return it;
    };
    // The cloth, and what carries it.
    const edge = arch(0.036, 18);
    const low = FRONT.cloth.low;
    const sheet = new THREE.Shape([[-(half - 0.036), low], [half - 0.036, low], ...edge].map(([x, y]) => new THREE.Vector2(x, y)));
    const web = new THREE.ShapeGeometry(sheet);
    const [uv, p] = [web.attributes.uv!, web.attributes.position!];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + half) / (half * 2), (p.getY(i) - low) / (RADIO.high - low));
    add(new THREE.Mesh(web, made({ map: cloth(small), lit })));
    const wood = made({ skin: { colour: '#5c3c29', grain: 'straight', depth: 0.4, gloss: 0.4 }, lit });
    const bar = (points: [number, number][], r: number, steps = 26) => add(new THREE.Mesh(bent(points.map(([x, y]) => [x, y, 0]), r, steps, 7).scale(1, 1, 0.7), wood));
    bar([[-(half - 0.036), low], ...edge.slice().reverse(), [half - 0.036, low]], 0.0062, 60);
    bar([[-(half - 0.03), low], [half - 0.03, low]], 0.0062, 2);
    // Every bar splits in two, and each half leans over to the other side, as in the window of a church.
    for (const s of [-1, 1]) {
      bar([[s * 0.048, low], [s * 0.048, 0.292], [s * 0.04, 0.336], [s * 0.012, 0.386], [s * -0.03, 0.418]], 0.0048);
      bar([[s * 0.048, low], [s * 0.048, 0.284], [s * 0.056, 0.325], [s * 0.078, 0.357], [s * 0.1, 0.37]], 0.0048);
    }

    // The dial, with a lamp behind it.
    const { dial: d } = FRONT;
    this.face = lettering(small ? 640 : 1024, small ? 166 : 266, () => {});
    this.light = new Bright({ map: this.face, color: '#000000' });
    const glass = new THREE.Shape();
    const [w, h] = [d.wide / 2, d.high / 2];
    glass.moveTo(-w + h, -h).lineTo(w - h, -h).absarc(w - h, 0, h, -Math.PI / 2, Math.PI / 2, false).lineTo(-w + h, h).absarc(-w + h, 0, h, Math.PI / 2, Math.PI * 1.5, false);
    const pane = new THREE.ShapeGeometry(glass, 14);
    const [q, at] = [pane.attributes.uv!, pane.attributes.position!];
    for (let i = 0; i < q.count; i++) q.setXY(i, at.getX(i) / d.wide + 0.5, at.getY(i) / d.high + 0.5);
    add(new THREE.Mesh(pane, this.light), 0, d.y);
    const brass = made({ skin: 'brass', lit });
    const rim = Array.from({ length: 40 }, (_, i): [number, number, number] => {
      const v = glass.getPoint(i / 40);
      return [v.x, v.y, 0];
    });
    add(new THREE.Mesh(bent(rim, 0.0042, 80, 8, true).scale(1, 1, 0.8), brass), 0, d.y);
    this.needle = add(new THREE.Mesh(new THREE.PlaneGeometry(0.0014, d.high * 0.88), new Bright({ color: '#7c1206' })), 0, d.y, OUT + 0.0012);

    // The eye. It is two halves of a disc, and what is between them is in the dark.
    const { eye } = FRONT;
    add(new THREE.Mesh(new THREE.CircleGeometry(eye.r, 32), new Bright({ color: '#04120a' })), 0, eye.y);
    const lid = (i: 0 | 1): THREE.Mesh => add(new THREE.Mesh(new THREE.CircleGeometry(eye.r * 0.94, 20, i ? -Math.PI / 2 : Math.PI / 2, Math.PI), this.green), 0, eye.y, OUT + 0.0006 + i * 0.0002);
    this.eye = [lid(0), lid(1)];
    add(new THREE.Mesh(ball(eye.r * 0.3, 12, 8).scale(1, 1, 0.5), made({ colour: '#17120e', lit })), 0, eye.y, OUT + 0.001);
    add(new THREE.Mesh(new THREE.TorusGeometry(eye.r * 1.12, 0.0026, 8, 30), brass), 0, eye.y);

    const { knobs: k } = FRONT;
    const knob = turned([[k.r * 1.25, 0], [k.r * 1.25, 0.002], [k.r * 0.98, 0.004], [k.r, 0.006], [k.r * 0.94, 0.017], [k.r * 0.84, 0.02], [k.r * 0.5, 0.0205], [0, 0.019]], 26).rotateX(Math.PI / 2);
    const dark = made({ skin: { colour: '#38241a', grain: 'mottled', depth: 0.2, gloss: 0.65 }, lit });
    const mark = made({ colour: '#e8d3a0', lit });
    const turns = (x: number): THREE.Mesh => {
      const it = add(new THREE.Mesh(knob, dark), x, k.y);
      const line = new THREE.Mesh(sawn([[-0.0011, k.r * 0.34], [0.0011, k.r * 0.34], [0.0011, k.r * 0.8], [-0.0011, k.r * 0.8]], 0.0012), mark);
      line.position.z = 0.0207;
      it.add(line);
      return it;
    };
    this.knobs = [turns(-k.apart), turns(k.apart)];

    this.glow = new Glow(group);
    this.glow.add([0, d.y, OUT + 0.02], 0.62);
    this.tune('', []);
  }

  /** Prints the dial: the chapters of a book are its stations. */
  tune(title: string, stations: readonly Station[]): void {
    dial(this.face.image as HTMLCanvasElement, title, stations);
    this.face.needsUpdate = true;
    this.stale = true;
  }

  /** What is there to touch, as a point on the front of it. */
  part(x: number, y: number): 'dial' | 'loud' | 'tune' | null {
    const { dial: d, knobs: k } = FRONT;
    if (Math.abs(x) < d.wide / 2 + 0.01 && Math.abs(y - d.y) < d.high / 2 + 0.012) return 'dial';
    if (Math.hypot(x + k.apart, y - k.y) < k.r * 1.6) return 'loud';
    if (Math.hypot(x - k.apart, y - k.y) < k.r * 1.6) return 'tune';
    return null;
  }
  /** How far along the dial that is. */
  along = (x: number): number => Math.min(1, Math.max(0, (x / FRONT.dial.wide + 0.5 - SCALE.from) / SCALE.long));

  touch(): void {
    this.stale = true;
  }

  /** Moves everything along. False if nothing has. */
  update(dt: number, still: boolean): boolean {
    const ease = (now: number, to: number, pace: number) => (still || Math.abs(to - now) < 0.002 ? to : now + (to - now) * (1 - Math.exp(-dt * pace)));
    // Tubes take a moment.
    const [warm, open] = [ease(this.warm, this.on ? 1 : 0, this.on ? 2.6 : 6), ease(this.open, this.on ? this.voice : 0, 22)];
    if (!this.stale && warm === this.warm && open === this.open) return false;
    this.stale = false;
    this.warm = warm;
    this.open = open;
    this.needle.position.x = (SCALE.from + SCALE.long * this.at - 0.5) * FRONT.dial.wide;
    this.knobs[0].rotation.z = TURN - this.loud * TURN * 2;
    this.knobs[1].rotation.z = TURN - this.at * TURN * 2;
    // The louder it gets, the less of the shadow below is left.
    const shut = 0.62 - open * 0.56;
    this.eye[0].rotation.z = -shut;
    this.eye[1].rotation.z = shut;
    this.light.color.setRGB(0.26 + 0.5 * warm, 0.2 + 0.4 * warm, 0.13 + 0.27 * warm);
    this.green.color.setRGB(0.02 + 0.08 * warm, 0.07 + 0.83 * warm, 0.04 + 0.32 * warm);
    this.glow.colour.setRGB(0.14, 0.074, 0.022).multiplyScalar(warm);
    return true;
  }
}
