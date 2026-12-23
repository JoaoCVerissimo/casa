import * as THREE from 'three';
import { Bright } from '../casa/bright';
import type { Thing } from '../casa/room';
import { Glow } from '../casa/glow';
import { decal, lettering } from '../casa/shell';
import { BEACON, plan } from './plan';

/**
 * The name of the place, off the top of a police box: white letters on black glass with a light behind
 * them, and a lamp that flashes whenever time does not pass the way it should.
 */

/** Letters of one even stroke. Every one is as high as 1, has its foot at 0, and says how wide it is. */
const STROKE = 0.17;
const LETTERS: Record<string, [wide: number, path: string]> = {
  T: [0.74, 'M0 .915H.74M.37 1V0'],
  A: [0.9, 'M.05 -.06L.45 1.06L.85 -.06M.16 .29H.74'],
  R: [0.74, 'M.085 0V1M0 .915H.4A.2225 .2225 0 0 0 .4 .47H.08M.38 .47L.7 -.06'],
  D: [0.82, 'M.085 0V1M0 .915H.3C.58 .915 .735 .745 .735 .5C.735 .255 .58 .085 .3 .085H0'],
  I: [0.17, 'M.085 0V1'],
  S: [0.66, 'M.575 .8C.52 .885 .43 .915 .335 .915C.18 .915 .095 .83 .095 .725C.095 .6 .2 .555 .34 .51C.5 .46 .59 .39 .59 .27C.59 .15 .48 .085 .335 .085C.21 .085 .1 .13 .04 .215'],
};

/** Writes a word in them, across the middle of a picture. `cap` is how high the letters are, and `apart` the space in between, in heights. */
function police(word: string, wide: number, high: number, cap: number, apart: number): THREE.CanvasTexture {
  return lettering(wide, high, (g) => {
    const all = [...word].map((l) => LETTERS[l]!);
    const write = () => {
      g.save();
      g.translate((wide - (all.reduce((sum, [w]) => sum + w, 0) + apart * (all.length - 1)) * cap) / 2, (high + cap) / 2);
      g.scale(cap, -cap);
      for (const [w, path] of all) {
        g.save();
        // Slanted strokes end as flat as the straight ones.
        g.beginPath();
        g.rect(-0.2, 0, w + 0.4, 1);
        g.clip();
        g.stroke(new Path2D(path));
        g.restore();
        g.translate(w + apart, 0);
      }
      g.restore();
    };
    g.lineWidth = STROKE;
    g.miterLimit = 12;
    g.strokeStyle = '#fff';
    // The glass spreads the light a little.
    g.filter = `blur(${cap * 0.13}px)`;
    g.globalAlpha = 0.5;
    write();
    g.filter = 'none';
    g.globalAlpha = 1;
    write();
  });
}

/** One flash of the lamp, in seconds. It swells and fades, it does not blink. */
const FLASH = 1.25;

export class Sign {
  readonly letters: THREE.Mesh;
  readonly lamp: THREE.Mesh;
  private paper = new Bright({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private glass = new Bright();
  private glow: Glow;
  private night = 0;
  private bright = -1;
  /** Seconds of flashing that are still to come. */
  private left = 0;
  /** As far as its light reaches. */
  private box = new THREE.Box3();

  constructor(scene: THREE.Scene, word: string) {
    const board = plan.boxes.findIndex((b) => b.tag === 'name');
    const [wide, high] = plan.boxes[board]!.size;
    this.paper.map = police(word, 1536, Math.round((1536 * high) / wide), 172, 0.72);
    this.letters = new THREE.Mesh(decal(plan, board, 'Z', [0, 0, 1, 1], 0.002), this.paper);
    const { x, y, z, r } = BEACON;
    const middle = y + 0.068 + BEACON.high / 2;
    this.lamp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, BEACON.high, 28, 1, true).translate(x, middle, z), this.glass);
    this.glow = new Glow(scene);
    this.glow.add([x, middle, z + 0.08], 1.5);
    this.box.setFromCenterAndSize(new THREE.Vector3(x, middle, z + 0.08), new THREE.Vector3(1.5, 1.5, 0)).expandByObject(this.letters);
    scene.add(this.letters, this.lamp);
    this.shine(0);
  }

  light(night: number): void {
    this.night = night;
    this.bright = -1;
    this.shine(0);
  }

  /** From resting, 0, to as bright as it gets, 1. */
  private shine(t: number): void {
    if (Math.abs(t - this.bright) < 0.004) return;
    this.bright = t;
    this.glass.color.setRGB(0.3 + 1.5 * t, 0.36 + 1.7 * t, 0.46 + 1.9 * t);
    this.glow.colour.setRGB(0.16, 0.24, 0.4).multiplyScalar(0.12 + 0.1 * this.night + 1.15 * t);
    this.paper.color.setRGB(1, 0.95, 0.84).multiplyScalar(0.86 + 0.5 * t);
  }

  /** `hurry` says whether a whole day is flying by at the moment. */
  thing(hurry: () => boolean): Thing {
    return {
      id: 'sign',
      handle: new THREE.Box3(),
      update: (_, dt) => {
        if (hurry()) this.left = Math.max(this.left, FLASH);
        if (this.left <= 0) return false;
        this.left = Math.max(0, this.left - dt);
        this.shine(Math.sin(((this.left % FLASH) / FLASH) * Math.PI) ** 2);
        return this.box;
      },
    };
  }

  /** So many flashes, starting now. */
  flash(times: number): void {
    this.left = times * FLASH;
  }
}
