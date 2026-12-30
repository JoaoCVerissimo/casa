import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { gilded } from '../casa/glow';
import type { Stuff } from '../casa/material';
import { Parts } from '../casa/parts';
import type { Thing } from '../casa/room';
import { ball } from '../casa/shapes';
import { decal } from '../casa/shell';
import type { Stage } from '../casa/stage';
import { CATALOGUE, DRAWER, plan } from './plan';
import { made, probe } from './stuff';

/** How long the drawer is, and how far it comes out, in metres. */
const [LONG, OUT] = [0.4, 0.34];
/** How many cards are in it. Every seventh stands out, so that nobody has to go through all of them. */
const CARDS = 34;

/**
 * The card catalogue, where whoever looks for something begins. One of its drawers comes out for them, and stays out for as
 * long as they are looking.
 */
export class Catalogue {
  /** What it says on top, in gold. */
  readonly sign: Stuff;
  private drawer: THREE.Mesh;
  /** How far it is open, in metres. */
  private out = 0;
  private reached = false;
  /** Where the drawer can be when it is not shut. */
  private box: THREE.Box3;

  constructor(private stage: Stage) {
    const { at: [x, y, z], wide, high } = DRAWER;
    const [w, h] = [wide / 2, high / 2];
    const parts = new Parts()
      .box([-w, -h, 0], [w, h, 0.014], 'oak', 0)
      .box([-0.068, 0.002, 0.014], [0.068, 0.058, 0.018], 'brass')
      .box([-0.058, 0.01, 0.018], [0.058, 0.05, 0.019], 'paper')
      .add(ball(0.013, 10, 6).translate(0, -0.032, 0.026), 'brass')
      .box([-w + 0.004, -h, -LONG], [-w + 0.014, h - 0.03, 0], 'oak')
      .box([w - 0.014, -h, -LONG], [w - 0.004, h - 0.03, 0], 'oak')
      .box([-w + 0.014, -h, -LONG], [w - 0.014, -h + 0.01, 0], 'oak');
    for (let i = 0; i < CARDS; i++) parts.box([-w + 0.02, -h + 0.01, -0.012 - i * 0.011], [w - 0.02, h - (i % 7 ? 0.03 : 0.018), -0.018 - i * 0.011], 'paper');
    this.drawer = stage.solid(parts.mesh(made({ lit: probe('catalogue') })));
    this.drawer.position.set(x, y, z);
    this.box = new THREE.Box3(new THREE.Vector3(x - w, y - h, z), new THREE.Vector3(x + w, y + h, z + OUT + 0.04));

    this.sign = made({ map: gilded(1416, 286, 'CATALOGUE', 150, 14), more: { transparent: true, depthWrite: false } });
    stage.scene.add(new THREE.Mesh(decal(plan, plan.boxes.findIndex((b) => b.tag === 'sign catalogue'), 'Z', [0, 0, 1, 1], 0.002), this.sign));
  }

  /** It leads nowhere by itself. The page has a button in front of it, and `seek.ts` knows what that does. */
  thing(casa: Pick<Casa, 'still' | 'seeking'>): Thing {
    const { x, z, wide, deep, top } = CATALOGUE;
    return {
      id: 'find',
      handle: new THREE.Box3(new THREE.Vector3(x - wide / 2, 0.02, z + deep / 2), new THREE.Vector3(x + wide / 2, top, z + deep / 2)),
      reach: (on) => (this.reached = on),
      update: (_, dt) => {
        const goal = this.reached || casa.seeking ? OUT : 0;
        const away = goal - this.out;
        if (!away) return false;
        // The last bit of it is so small that nobody sees it.
        this.out = casa.still || Math.abs(away) < 0.001 ? goal : this.out + away * (1 - Math.exp(-dt * 7));
        this.drawer.position.z = DRAWER.at[2] + this.out;
        // Every now and then the sun gets here. Then there is a shadow that comes along.
        const part = this.box.clone();
        this.stage.cast(this.box, part, false);
        return part;
      },
    };
  }
}
