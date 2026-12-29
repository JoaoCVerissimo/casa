import * as THREE from 'three';
import { Bright } from './bright';
import { Glow } from './glow';
import type { Rgb } from './light';
import type { Make, Stuff } from './material';
import { inward } from './shapes';
import { together } from './shell';
import type { Stage } from './stage';

/** Half a tube of glass with both ends shut, lying along x. */
function shade(r: number): THREE.BufferGeometry {
  const half = new THREE.CylinderGeometry(r, r, 0.3, 28, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  half.scale(1, 1.08, 1);
  const ends = [-1, 1].map((s) => new THREE.CircleGeometry(r, 20, 0, Math.PI).scale(1, 1.08, 1).rotateY((s * Math.PI) / 2).translate(s * 0.15, 0, 0));
  return together([half, ...ends].map((p) => p.toNonIndexed()), [['position', 3], ['normal', 3], ['uv', 2]]);
}

/** Reading lamps: green glass over brass, the way banks and libraries had them. Their feet are part of the plan, see `deskLamp`. */
export class ReadingLamps {
  /** What shines in them, for anything else that is on whenever they are. */
  readonly bulb = new Bright();
  readonly glow: Glow;
  private glass: Stuff;
  private inside: Stuff;

  constructor(stage: Stage, made: Make, lit: number[][], lamps: readonly { x: number; y: number; z: number }[]) {
    this.glow = new Glow(stage.scene);
    this.glass = made({ skin: { colour: '#1c5a3a', grain: 'mottled', depth: 0.05, gloss: 0.85 }, lit });
    this.inside = made({ colour: '#e9efdf', lit });
    for (const { x, y, z } of lamps) {
      for (const [g, m] of [[shade(0.078), this.glass], [inward(shade(0.075)), this.inside]] as const) stage.solid(new THREE.Mesh(g, m)).position.set(x, y - 0.015, z + 0.03);
      const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.12, 6, 12).rotateZ(Math.PI / 2), this.bulb);
      bulb.position.set(x, y + 0.012, z + 0.03);
      stage.scene.add(bulb);
      this.glow.add([x, y - 0.06, z + 0.03], 0.9);
    }
  }

  /** `desk` is how strong the light on a desk is right now. */
  light(desk: Rgb): void {
    this.glow.colour.setRGB(0.2, 0.16, 0.075).multiplyScalar(Math.min(1, desk[0] / 3));
    this.glass.emissive.setRGB(0.012, 0.2, 0.07).multiplyScalar(desk[0] * 0.5);
    this.inside.emissive.setRGB(...desk).multiplyScalar(0.5);
    this.bulb.color.setRGB(...desk).multiplyScalar(1.6).addScalar(0.2);
  }
}
