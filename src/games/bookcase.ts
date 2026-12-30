import * as THREE from 'three';
import { Bright } from '../casa/bright';
import { FURTHER } from '../casa/house';
import { Parts } from '../casa/parts';
import type { Thing } from '../casa/room';
import { carved, shell } from '../casa/shell';
import { sawn } from '../casa/shapes';
import type { Skin } from '../casa/skins';
import type { Stage } from '../casa/stage';
import { CASE, DARK, GILT, HINGE, LOOSE, OAK, plan, ROOM, SHELF, WOOD } from './plan';
import { made, probe } from './stuff';

const { x, wide, high, front, back } = FURTHER.backroom;
const { smoothstep } = THREE.MathUtils;
/** Shut, and as far as it opens for whoever only pulls the book. */
const [SHUT, AJAR] = [0, 0.46];
const RED: Skin = { colour: '#7a231b', grain: 'leather', depth: 0.32, gloss: 0.4 };

/** The part of the bookcase that is a door. Somebody has to know which book to pull. */
export class Bookcase implements Thing {
  readonly id = 'backroom';
  /** All of the shelf the book is on, because the book alone would be hard to hit with a finger. */
  readonly handle = new THREE.Box3(new THREE.Vector3(x - wide / 2, LOOSE.low, LOOSE.z - 0.1), new THREE.Vector3(x + wide / 2, LOOSE.top, LOOSE.z));
  /** The light behind it, for as long as nobody can see the room itself. */
  readonly light = new Bright();
  private case = new THREE.Group();
  private book = new THREE.Group();
  private behind = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), this.light);
  private reached = false;
  /** How far the door is open, and how far somebody has pulled the book, both from 0 to 1. */
  private open = SHUT;
  private pulled = 0;

  constructor(private stage: Stage) {
    const { scene } = stage;
    this.case.position.set(HINGE.x, 0, HINGE.z);
    // Its light has been measured where it stands when it is shut, and it takes that along. So nobody can tell where it ends.
    const add = (material: THREE.Material, shape: () => THREE.BufferGeometry) => {
      const it = stage.large(stage.solid(stage.shaped(material, () => shape().translate(-HINGE.x, 0, -HINGE.z))));
      it.frustumCulled = false;
      this.case.add(it);
    };
    // Some of its edges have never seen any light, because they touch the rest of the bookcase when it is shut.
    const some = new THREE.Color(0.02, 0.011, 0.005);
    add(made({ emissive: some }), () => shell(plan, (tag) => tag === CASE));
    add(made({ lit: 'corners', emissive: some }), () => carved(plan, (tag) => tag === CASE));

    const { x: at, y, z, wide: thick, high: tall, deep } = LOOSE;
    const parts = new Parts();
    // The back of an old book is round. From its foot, where it tips over.
    parts.add(sawn([[-thick / 2, -deep], [thick / 2, -deep], [thick / 2, -0.007], [thick / 4, -0.001], [0, 0.001], [-thick / 4, -0.001], [-thick / 2, -0.007]], tall).rotateX(-Math.PI / 2).scale(1, 1, -1).translate(0, tall / 2, 0), RED, 1);
    for (const up of [0.12, 0.2, 0.72, 0.8]) parts.box([-thick / 2 + 0.002, tall * up, -0.004], [thick / 2 - 0.002, tall * up + 0.006, 0.0025], GILT, 0);
    this.book.add(parts.mesh(made({ lit: probe('loose') })));
    this.book.position.set(at - HINGE.x, y, z - HINGE.z);
    this.case.add(this.book);
    // The end that is next to the hinge. The plan leaves it out, because nobody sees it before the door swings open.
    const end = new Parts();
    end.box([0.0012, 0.002, ROOM.north - HINGE.z], [0.005, SHELF.low - 0.05, -0.002], DARK, 1);
    end.box([0.0012, SHELF.low - 0.05, ROOM.north - HINGE.z], [0.005, SHELF.low - 0.001, 0.048], DARK, 2);
    this.case.add(end.mesh(made({ lit: probe('case') })));

    // What the wall looks like where it has been cut, and the step into the next room.
    const e = HINGE.x + wide + 0.0035;
    const frame = new Parts();
    frame.box([e, 0.002, back], [e + 0.03, high + 0.02, ROOM.north + 0.001], WOOD, 1);
    frame.box([e + 0.0005, 0.002, ROOM.north], [e + 0.004, SHELF.low - 0.05, front - 0.001], DARK, 1);
    frame.box([e + 0.0005, SHELF.low - 0.05, ROOM.north], [e + 0.004, SHELF.low - 0.001, front + 0.048], DARK, 2);
    frame.box([HINGE.x - 0.02, high + 0.001, back], [e + 0.03, high + 0.019, front - 0.1], DARK, 0);
    frame.box([HINGE.x - 0.02, -0.02, back], [e + 0.03, 0.003, front - 0.035], OAK, 0);
    this.behind.position.set(x, high / 2, back + 0.004);
    scene.add(this.case, frame.mesh(made({ lit: probe('case') })), stage.large(this.behind));
    this.move();
  }

  private move(): void {
    const { open, pulled } = this;
    // Back first, and then to the side. That is how it gets past its neighbours.
    this.case.position.z = HINGE.z - HINGE.sinks * smoothstep(open, 0, 0.3);
    this.case.rotation.y = smoothstep(open, 0.22, 1) * Math.PI * 0.485;
    this.book.rotation.x = pulled * 0.42;
    this.behind.visible = open > 0 && !this.beyond;
  }
  private beyond = false;

  reach(on: boolean): void {
    this.reached = on;
  }

  update(_: number, dt: number, share: number, beyond: boolean): boolean {
    const through = share > 0;
    // It opens a little for whoever is curious, as soon as there is something to see behind it.
    const goals = [through ? 1 : this.reached && beyond ? AJAR : SHUT, through || this.reached ? 1 : 0] as const;
    const step = (now: number, goal: number, speed: number) => (Math.abs(goal - now) < 0.002 ? goal : now + (goal - now) * (1 - Math.exp(-dt * speed)));
    const [open, pulled] = [step(this.open, goals[0], through ? 4.6 : 3.4), step(this.pulled, goals[1], 9)];
    if (open === this.open && pulled === this.pulled && beyond === this.beyond) return false;
    [this.open, this.pulled, this.beyond] = [open, pulled, beyond];
    this.move();
    this.stage.stir();
    return true;
  }
}
