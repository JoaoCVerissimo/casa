import * as THREE from 'three';
import type { Make } from './material';
import type { Vec } from './plan';
import type { Skin } from './skins';

/** What a tool looks like. `News` is what the sheet of paper has to say to the thing it belongs to. */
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
export const glass = (made: Make, lit: number[][]): THREE.Material =>
  made({ skin: { colour: '#0b0f0e', grain: 'mottled', depth: 0, gloss: 0.97 }, lit, more: { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } });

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

/** A picture that lies around in a room. It can be swapped for another one, like one of the visitor's own. */
export class Picture {
  readonly map: THREE.CanvasTexture;
  private pen: CanvasRenderingContext2D;

  constructor(private wide: number, private high: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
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
