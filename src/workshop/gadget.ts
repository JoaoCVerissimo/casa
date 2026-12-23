import * as THREE from 'three';
import type { Vec } from '../casa/plan';
import type { Skin } from '../casa/skins';
import { dice } from '../lib/dice';
import { made, probe, type Probe } from './stuff';

/** What a tool looks like. `News` is what the tool on the sheet of paper has to say to the thing on the bench. */
export interface Gadget<News = never> {
  /** Standing on the floor of its own little world, looking at the visitor. */
  group: THREE.Object3D;
  /** How to look at it from close by. */
  look: {
    /** The middle of it. */
    at: Vec;
    /** How many metres of it have to fit into the picture, across and up. */
    wide: number;
    high: number;
    /** Radians: how far around it to walk, and how far to look down. */
    turn?: number;
    nod?: number;
  };
  /** Somebody is about to touch it, or has thought better of it. */
  reach?(on: boolean): void;
  hear?(news: News): void;
  /** Moves things along. `near` is how much of the way to it the camera is. True means it is not finished. */
  update?(seconds: number, dt: number, near: number): boolean;
}

export const GOLD: Skin = { colour: '#e0aa3e', grain: 'mottled', depth: 0.05, gloss: 0.94, metal: true };
export const SILVER: Skin = { colour: '#d6d8d8', grain: 'mottled', depth: 0.04, gloss: 0.94, metal: true };
export const enamel = (colour: string, gloss = 0.62): Skin => ({ colour, grain: 'mottled', depth: 0.07, gloss });

/** Glass: nothing but what it mirrors. */
export const glass = (at: Probe): THREE.Material =>
  made({ skin: { colour: '#0b0f0e', grain: 'mottled', depth: 0, gloss: 0.97 }, lit: probe(at), more: { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } });

/** Anything that swings, and comes to rest where it should. Without any pull it is a wheel, which stops wherever it is. */
export class Spring {
  at = 0;
  speed = 0;
  goal = 0;

  /** `stiff` is how hard it pulls, and `rub` how soon it stops. */
  constructor(private stiff: number, private rub: number) {}

  /** True while it is still moving. */
  step(dt: number): boolean {
    // Small steps, so that it stays calm on a slow computer.
    const steps = Math.ceil(dt / 0.008);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.speed += ((this.goal - this.at) * this.stiff - this.speed * this.rub) * h;
      this.at += this.speed * h;
    }
    if ((!this.stiff || Math.abs(this.goal - this.at) < 2e-4) && Math.abs(this.speed) < 2e-3) {
      if (this.stiff) this.at = this.goal;
      this.speed = 0;
      return false;
    }
    return true;
  }
}

/** Goes from 0 to 1 in some seconds, once somebody has started it. */
export class Run {
  private left = 0;
  constructor(readonly long: number) {}
  start(): void {
    this.left = this.long;
  }
  get on(): boolean {
    return this.left > 0;
  }
  get at(): number {
    return 1 - this.left / this.long;
  }
  step(dt: number): boolean {
    if (this.left <= 0) return false;
    this.left = Math.max(0, this.left - dt);
    return true;
  }
}

export const ease = (t: number): number => t * t * (3 - 2 * t);
/** Up and down again within `from` and `to`, and 0 outside of it. */
export const bump = (t: number, from: number, to: number): number => (t <= from || t >= to ? 0 : Math.sin(((t - from) / (to - from)) * Math.PI));

/** A picture that lies around in the workshop. It can be swapped for one of the visitor's own. */
export class Picture {
  readonly map: THREE.CanvasTexture;
  private pen: CanvasRenderingContext2D;

  constructor(private wide = 1024, private high = 768, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void = landscape) {
    const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
    // Nobody reads it. But this keeps the graphics card out of it, which would need a moment to learn how to write.
    this.pen = canvas.getContext('2d', { willReadFrequently: true })!;
    draw(this.pen, wide, high);
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
  }

  /** Puts another picture in its place, as large as it goes. */
  show(it: CanvasImageSource, w: number, h: number, paper = '#efe4cb'): void {
    const { pen: g } = this;
    g.fillStyle = paper;
    g.fillRect(0, 0, this.wide, this.high);
    const s = Math.min(this.wide / w, this.high / h);
    g.drawImage(it, (this.wide - w * s) / 2, (this.high - h * s) / 2, w * s, h * s);
    this.map.needsUpdate = true;
  }

  draw(how: (g: CanvasRenderingContext2D, w: number, h: number) => void): void {
    how(this.pen, this.wide, this.high);
    this.map.needsUpdate = true;
  }
}

/** The country around Samora Correia: a river, a field, and a cork oak. Painted from memory, by a computer. */
export function landscape(g: CanvasRenderingContext2D, W: number, H: number): void {
  const wash = (from: number, to: number, stops: [number, string][]) => {
    const paint = g.createLinearGradient(0, from * H, 0, to * H);
    for (const [at, c] of stops) paint.addColorStop(at, c);
    return paint;
  };
  g.save();
  g.fillStyle = wash(0, 0.6, [[0, '#4f7fa8'], [0.45, '#a9c3c4'], [0.8, '#f0d6a0'], [1, '#f3c078']]);
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fbeebf';
  g.beginPath();
  g.arc(W * 0.69, H * 0.4, H * 0.052, 0, 7);
  g.fill();
  const hill = (base: number, size: number, long: number, shift: number, paint: string | CanvasGradient) => {
    g.fillStyle = paint;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) g.lineTo(x, H * (base - size * Math.sin((x / W) * long + shift)));
    g.lineTo(W, H);
    g.fill();
  };
  hill(0.55, 0.032, 5, 0.6, '#8d9da0');
  hill(0.58, 0.02, 8, 2.2, '#7d8c74');
  g.fillStyle = wash(0.58, 0.72, [[0, '#f0cf93'], [0.4, '#b7c4b8'], [1, '#6d93a3']]);
  g.fillRect(0, H * 0.585, W, H * 0.15);
  g.fillStyle = 'rgb(253 238 190 / .7)';
  for (let i = 0; i < 24; i++) {
    const w = W * (0.02 + ((i * 7) % 5) * 0.012);
    g.fillRect(W * 0.69 - w / 2 + Math.sin(i * 2.1) * W * 0.012, H * (0.592 + i * 0.0055), w, H * 0.0022);
  }
  hill(0.725, 0.022, 4, 3.4, wash(0.68, 1, [[0, '#b39a4a'], [0.4, '#a07c33'], [1, '#6b4a20']]));
  g.strokeStyle = 'rgb(70 45 15 / .28)';
  g.lineWidth = H * 0.004;
  for (let i = -14; i < 30; i++) {
    g.beginPath();
    g.moveTo(W * (0.42 + i * 0.012), H * 0.735);
    g.lineTo(W * (0.42 + i * 0.085), H);
    g.stroke();
  }
  // The tree.
  g.fillStyle = g.strokeStyle = '#3d2716';
  g.lineCap = 'round';
  const limb = (x: number, y: number, turn: number, long: number, thick: number) => {
    const [a, b] = [x + Math.cos(turn) * long, y - Math.sin(turn) * long];
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(a, b);
    g.stroke();
    if (thick > H * 0.007) for (const d of [-0.55, 0.42]) limb(a, b, turn + d, long * 0.72, thick * 0.62);
  };
  limb(W * 0.24, H * 0.84, 1.5, H * 0.16, H * 0.036);
  const random = dice(12);
  // Leaves in clouds: dark ones first, and light ones on the side of the sun.
  const clouds = [[0, 0, 1], [-0.095, 0.025, 0.82], [0.1, 0.03, 0.8], [-0.05, -0.065, 0.78], [0.055, -0.06, 0.8], [0.145, 0.075, 0.5], [-0.145, 0.08, 0.5]] as const;
  for (const [tone, many, shift] of [['#26341a', 300, 0.014], ['#3b4a22', 330, 0.004], ['#56642d', 260, -0.01], ['#7f8840', 150, -0.024], ['#b0a452', 46, -0.034]] as const) {
    g.fillStyle = tone;
    for (let i = 0; i < many; i++) {
      const [x, y, size] = clouds[i % clouds.length]!;
      const a = random() * 7;
      const r = Math.sqrt(random()) * 0.078 * size * (1 + shift * 6);
      g.beginPath();
      g.ellipse(W * (0.24 + x * 0.9 - shift * 0.55) + Math.cos(a) * r * W * 0.95, H * (0.47 + y + shift) + Math.sin(a) * r * H * 0.92, W * (0.006 + random() * 0.008), H * (0.005 + random() * 0.007), random() * 3, 0, 7);
      g.fill();
    }
  }
  g.restore();
}
