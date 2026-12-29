import * as THREE from 'three';
import { Spring } from '../casa/gadget';
import { Parts } from '../casa/parts';
import type { Vec } from '../casa/plan';
import { rod, stepped } from '../casa/shapes';
import { solid } from '../casa/shadow';
import { carved, lettering } from '../casa/shell';
import type { Skin } from '../casa/skins';
import type { Stage } from '../casa/stage';
import { FILM } from './film';
import { many, stud } from './many';
import { opening } from './opening';
import { BARS_OF_DOOR, DOOR_STUDS, MOVES, PILLAR, plan, ROOM, VAULT } from './plan';
import { made, probe } from './stuff';

/** What the sheet can tell the vault: whether the film is running. */
export interface VaultNews {
  runs: boolean;
}

/** How long the door takes to open, and to close again, in seconds. */
const [OPENS, CLOSES] = [2.8, 1.7];
/** The reel turns the way a projector pulls on it: so many small steps a second, and so many of them all the way around. */
const [STEPS, AROUND] = [12, 72];
/** How far the bars go in, in metres. */
const SLIDE = 0.075;
/** What is on the reel is nearly black, and shines like wet leather. */
const CELLULOID: Skin = { colour: '#2b201b', grain: 'mottled', depth: 0.1, gloss: 0.74 };
/** What the reel is made of: brighter than steel, and not as smooth. */
const TIN: Skin = { colour: '#e2dccf', grain: 'mottled', depth: 0.06, gloss: 0.62, metal: true };
/** How large the reel is, how much film there is on it, and what that is wound around. */
const [REEL, FULL, HUB] = [0.41, 0.35, 0.08];

/** A round door in the west, and the film behind it. */
export class Vault {
  /** What to touch: the door, and the frame it is in. */
  readonly handle = new THREE.Box3(new THREE.Vector3(VAULT.x - 1.17, VAULT.y - 1.17, ROOM.north + 0.1), new THREE.Vector3(VAULT.x + 1.17, VAULT.y + 1.17, ROOM.north + 0.42));
  private door = new THREE.Group();
  private wheel = new THREE.Group();
  private bars: THREE.InstancedMesh;
  private reel: THREE.Mesh;
  /** Whether it should be open, and how far it is. */
  private wanted = false;
  private at = 0;
  /** Somebody is about to touch it. */
  private nudge = new Spring(60, 9);
  /** The film is running. And how long it is until the reel takes its next step, in seconds. */
  private runs = false;
  private next = 0;
  private body = new THREE.Box3();
  private part = new THREE.Box3();
  private round = new THREE.Box3();
  private shades = false;

  constructor(private stage: Stage) {
    const { door, wheel } = this;
    const { hinge } = VAULT;
    const axle: Vec = [VAULT.x, VAULT.y, ROOM.north + 0.1];
    const metal = made({ lit: 'corners' });
    /** Something out of the plan that turns around a point of its own. */
    const loose = (tag: string, about: Vec) => {
      const it = stage.large(solid(stage.shaped(metal, () => carved(plan, (t) => t === tag))));
      it.position.set(-about[0], -about[1], -about[2]);
      return it;
    };
    door.name = MOVES.door;
    door.position.set(...hinge);
    wheel.position.set(axle[0] - hinge[0], axle[1] - hinge[1], axle[2] - hinge[2]);
    wheel.add(loose(MOVES.wheel, axle));
    const polished = made({ skin: 'steel', lit: 'copy' });
    const heads = solid(many(stud(), polished, DOOR_STUDS));
    heads.position.set(-hinge[0], -hinge[1], -hinge[2]);
    // A bar that lies along x. How thin it is, and where it goes, is up to `set`.
    const bar = stepped([[0, -0.14], [0.82, -0.14], [1, -0.132], [1, 0.132], [0.82, 0.14], [0, 0.14]], 14).rotateZ(-Math.PI / 2);
    this.bars = solid(many(bar, polished, BARS_OF_DOOR.map(({ spot }) => ({ at: [0, 0, 0], spot }))));
    this.bars.position.copy(wheel.position);
    door.add(loose(MOVES.door, hinge), wheel, heads, this.bars);
    this.reel = this.film();
    this.set();
    stage.scene.add(door);
    this.body.setFromObject(door);
  }

  /** A reel on a stand, on top of the pillar, and a plate that says what is on it. */
  private film(): THREE.Mesh {
    const { stage } = this;
    const { x, z, top, front } = PILLAR;
    const lit = probe('vault');
    const skin = made({ lit });
    const stand = new Parts()
      .add(stepped([[0.15, 0], [0.152, 0.008], [0.14, 0.018], [0.06, 0.026], [0.03, 0.036], [0, 0.036]], 40), 'brass')
      .add(rod([0, 0.03, 0], [0, VAULT.y - top + 0.02, 0], 0.0135, 16, 0.011), 'brass')
      .add(rod([0, VAULT.y - top, -0.012], [0, VAULT.y - top, 0.135], 0.0085, 14), 'steel')
      .mesh(skin);
    stand.position.set(x, top, z - 0.075);

    const side = new THREE.Shape().absarc(0, 0, REEL, 0, Math.PI * 2, false) as THREE.Shape;
    for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) / 5) * Math.PI * 2 + Math.PI / 2;
      side.holes.push(new THREE.Path().absarc(Math.cos(a) * 0.236, Math.sin(a) * 0.236, 0.094, 0, Math.PI * 2, true) as THREE.Path);
    }
    const flange = () => new THREE.ExtrudeGeometry(side, { depth: 0.003, curveSegments: 40, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelOffset: -0.0015, bevelSegments: 1 });
    const parts = new Parts()
      .add(flange().translate(0, 0, 0.021), TIN)
      .add(flange().translate(0, 0, -0.024), TIN)
      .add(stepped([[FULL, -0.0175], [FULL, 0.0175], [HUB, 0.0175]], 72).rotateX(Math.PI / 2), CELLULOID)
      .add(stepped([[HUB, 0.018], [HUB, 0.03], [HUB - 0.006, 0.034], [0.03, 0.034], [0.028, 0.046], [0.014, 0.05], [0, 0.05]], 40).rotateX(Math.PI / 2), 'brass');
    // Somebody has marked where it begins, so that one can see it turn.
    parts.box([-0.012, HUB + 0.008, 0.0255], [0.012, REEL - 0.012, 0.0268], 'paper');
    const reel = parts.mesh(skin);
    reel.position.set(x, VAULT.y, z);

    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.07), made({
      lit,
      map: lettering(1024, 180, (g) => {
        const gold = g.createLinearGradient(0, 0, 1024, 180);
        for (const [at, c] of [[0, '#c79a4c'], [0.4, '#e6c37c'], [1, '#b98a3e']] as const) gold.addColorStop(at, c);
        g.fillStyle = gold;
        g.fillRect(0, 0, 1024, 180);
        g.strokeStyle = g.fillStyle = '#2a1a0c';
        g.lineWidth = 4;
        g.strokeRect(14, 14, 996, 152);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '600 74px "EB Garamond Variable", Garamond, serif';
        g.fillText(FILM.title, 512, 94, 940);
      }),
    }));
    plate.position.set(x, top - 0.13, front + 0.0095);
    plate.receiveShadow = true;
    stage.scene.add(stand, reel, plate);
    this.round.setFromObject(reel);
    return reel;
  }

  /** Puts everything where it belongs, as far as the door is open. */
  private set(): void {
    const { wheel, bars, door } = opening(this.at);
    this.door.rotation.y = -VAULT.open * door;
    this.wheel.rotation.z = -(wheel * 1.4 + this.nudge.at) * Math.PI * 2;
    const m = new THREE.Matrix4();
    const [turn, far, size] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
    BARS_OF_DOOR.forEach(({ a, mid, thick, out }, i) => {
      const r = mid - (1 - bars) * SLIDE;
      turn.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
      this.bars.setMatrixAt(i, m.compose(far.set(Math.cos(a) * r, Math.sin(a) * r, out), turn, size.set(1, thick, thick)));
    });
    this.bars.instanceMatrix.needsUpdate = true;
  }

  /** Somebody is on their way to it, or on their way back. */
  open(on: boolean): void {
    this.wanted = on;
  }
  reach(on: boolean): void {
    this.nudge.goal = on && !this.at ? 0.045 : 0;
  }
  hear({ runs }: VaultNews): void {
    this.runs = runs;
    this.next = 0;
  }

  /** Moves it along. What comes back is the same as for any other thing, see `room.ts`. */
  update(dt: number, still: boolean): boolean | number | THREE.Box3 {
    const goal = Number(this.wanted);
    const swings = this.at !== goal;
    if (swings) this.at = still ? goal : goal ? Math.min(1, this.at + dt / OPENS) : Math.max(0, this.at - dt / CLOSES);
    if (this.nudge.step(dt) || swings) {
      this.set();
      return this.around();
    }
    // Once it is closed, nobody sees it turn.
    if (!this.runs || still || !this.at) return false;
    this.next -= dt;
    if (this.next > 0) return this.next;
    this.next = Math.max(0, this.next + 1 / STEPS);
    this.reel.rotation.z -= (Math.PI * 2) / AROUND;
    return this.round;
  }

  /** Everything that has changed since the last time: where the door is, where it was, and what the sun makes of that. */
  private around(): THREE.Box3 {
    const { body, part, stage } = this;
    part.copy(body);
    part.union(body.setFromObject(this.door)).union(this.handle).expandByScalar(0.04);
    this.shades = stage.cast(body, part, this.shades);
    return part;
  }
}
