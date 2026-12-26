import * as THREE from 'three';
import { bookShape, put } from '../casa/books';
import { Bright } from '../casa/bright';
import { Clock } from '../casa/clock';
import { Door } from '../casa/door';
import { gilded, Glow } from '../casa/glow';
import { DOOR, DOORS, type DoorId } from '../casa/house';
import type { Light } from '../casa/light';
import type { Stuff } from '../casa/material';
import type { Stand } from '../casa/pose';
import { Probe } from '../casa/probe';
import type { Thing } from '../casa/room';
import { Stage } from '../casa/stage';
import type { Box } from '../casa/plan';
import { ball, bent, inward, rod, turned } from '../casa/shapes';
import { carved, decal, lettering, litBy, lookOf, sheetAt, shell, slab, together } from '../casa/shell';
import type { Sun } from '../lib/sun';
import { earth } from './earth';
import { Cat } from './animals/cat-body';
import { OwlBody } from './animals/owl-body';
import { ARMS, BALUSTER, balusters, CHANDELIERS, CLOCK, GALLERY, GLOBE, HALL, LAMPS, LANDING, OCULUS, OPENINGS, OVER, plan, REACH, rows, RUG } from './plan';
import { rug } from './rug';
import { oldBooks, type Taken } from './shelving';
import { Sign } from './sign';
import { air, made, probe } from './stuff';

/**
 * The room itself, and the back of every shelf, seen wherever a book is missing. That is the darkest place there is, also
 * in the niche, or its books would not stand out. What the bookcases carry on their heads sticks out a little, and so do two
 * of the boards over a door. So there is a sliver to see of the one from below, and of the others from above. All of that
 * comes last, because every board gets its piece of the tree in turn, and the others should keep theirs.
 */
const walls = () => shell(plan, (tag) => tag !== 'floor', (quad) => {
  for (const r of rows) {
    const b = plan.boxes[r.box]!;
    const { axis, sign } = lookOf(r.wall.out);
    quad({ ...b, size: b.size.map((d, k) => (k === 1 ? r.clear : d)) as Box['size'], at: [b.at[0], r.foot + r.clear / 2, b.at[2]] },
      r.wall.out, (s, t) => sheetAt(plan, r.box, r.wall.out, s, t), r.clear > 0.5 ? 0.46 : 0.4, -sign * (b.size[axis]! / 2 - 0.002));
  }
  plan.boxes.forEach((b, i) => {
    const side = b.tag === 'head' ? 'y' : b.tag === 'cap' || b.tag === 'lintel' ? 'Y' : null;
    if (!side) return;
    // It gets the light of the front, only less of it. In the north that runs along x, and on the other two walls along z.
    const front = b.sides.at(-1)!;
    quad(b, side, (s, t) => sheetAt(plan, i, front, front === 'Z' ? s : t, side === 'y' ? 0 : 1), side === 'y' ? 0.4 : 0.8);
  });
});

/** Where to stand to see all of it. Two things have to be in the picture at any size: a sliver of the sky, and the foot of the stairs. */
const EYE = 4;
const BACK = 14;
export const stand: Stand = {
  x: 0, eye: EYE, z: BACK,
  up: (HALL.top + 0.62 - EYE) / (BACK - OCULUS.z + OCULUS.r),
  down: EYE / (BACK - LANDING.south - 4.5),
  far: BACK - HALL.north,
  half: HALL.east + 0.2,
  least: 4.6,
};

const boxOf = (tag: string) => plan.boxes.findIndex((b) => b.tag === tag);

/** Sunlight you can see, because there is dust in every library. It leans the way the sun does. */
class Beam {
  readonly mesh: THREE.Mesh;
  private to = { value: new THREE.Vector3(0, -1, 0) };
  private colour = { value: new THREE.Color(0, 0, 0) };

  constructor() {
    const material = new THREE.ShaderMaterial({
      uniforms: { uTo: this.to, uColour: this.colour },
      vertexShader: `
uniform vec3 uTo;
varying vec3 vNormal, vEye;
varying float vDown;
void main() {
  vDown = position.y;
  vec3 at = vec3(position.x, 0., position.z) + uTo * position.y;
  // The outside of a leaning tube is square to its rim and to the way it leans.
  vNormal = normalize(cross(vec3(-position.z, 0., position.x), uTo));
  vec4 world = modelMatrix * vec4(at, 1.);
  vEye = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
      fragmentShader: `
uniform vec3 uColour;
varying vec3 vNormal, vEye;
varying float vDown;
void main() {
  // The middle is thicker than the edges, and all of it thins out on the way down.
  float thick = abs(dot(normalize(vNormal), normalize(vEye)));
  gl_FragColor = vec4(uColour * pow(thick, 1.7) * (1. - .62 * vDown) * smoothstep(0., .03, vDown), 1.);
}`,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      transparent: true,
    });
    const tube = new THREE.CylinderGeometry(OCULUS.r - 0.05, OCULUS.r - 0.05, 1, 64, 12, true).translate(0, -0.5, 0).scale(1, -1, 1);
    this.mesh = new THREE.Mesh(tube, material);
    this.mesh.frustumCulled = false;
    this.mesh.position.set(OCULUS.x, HALL.top, OCULUS.z);
  }

  /** `sun` points to where the sun is. */
  set(sun: THREE.Vector3, colour: readonly [number, number, number]): void {
    this.mesh.visible = sun.y > 0.05 && Math.max(...colour) > 0.01;
    // Down to the floor, or as far as the walls.
    const far = Math.min(HALL.top / Math.max(0.05, sun.y), 14);
    this.to.value.copy(sun).multiplyScalar(-far);
    this.colour.value.setRGB(...colour).multiplyScalar(0.06);
  }
}

export class Library {
  readonly stage: Stage;
  readonly scene: THREE.Scene;
  readonly clock = new Clock(made, probe('clock'), CLOCK.r, [0, CLOCK.y, HALL.north + GALLERY.deep + CLOCK.out - 0.028]);
  /** The ways out, which can be touched like anything else. */
  readonly doors: Thing[];
  readonly sign: Sign;
  /** The animals, and the light around each of them. */
  readonly low = new Probe(probe('ground 21'));
  readonly cat = new Cat(this.low);
  readonly high = new Probe(probe('perch sign'));
  readonly owl = new OwlBody(this.high);
  private above = new Bright();
  private well = new Bright();
  private bulbs = new Bright();
  private glow: Record<'above' | 'desk', Glow>;
  private shades: Stuff;
  private inside: Stuff;
  private bulb = new Bright();
  private globe: THREE.Mesh;
  private beyond = new Bright();
  private spill = new Bright({ map: wedge(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  private signs: Stuff[] = [];
  private beam = new Beam();

  constructor(renderer: THREE.WebGLRenderer, sheet: Promise<THREE.Texture>, taken: Taken[], private small: boolean) {
    this.stage = new Stage(renderer, air, sheet, plan, OPENINGS, { mirror: [0, 2.6, -0.5], small, warmth: [1, 0.72, 0.5] });
    const scene = (this.scene = this.stage.scene);
    const { stage } = this;
    const solid = <T extends THREE.Mesh>(m: T): T => stage.solid(m);
    const large = <T extends THREE.Mesh>(m: T): T => stage.large(m);
    this.glow = { above: new Glow(scene), desk: new Glow(scene) };

    large(solid(stage.shaped(made(), walls)));
    const { shade: near } = this.cat;
    large(solid(stage.shaped(made({ lit: 'corners', shade: near }), () => carved(plan))));
    scene.add(this.cat.group, this.owl.group);

    const ground = boxOf('floor');
    const floor = large(solid(new THREE.Mesh(slab(plan, ground), made({ skin: 'oak', parquet: 'herringbone', shade: near }))));
    floor.castShadow = false;
    const carpet = large(solid(new THREE.Mesh(
      litBy(plan, ground, 'Y', 1, new THREE.PlaneGeometry(RUG.wide, RUG.deep).rotateX(-Math.PI / 2).translate(RUG.x, 0.008, RUG.z)),
      made({ map: rug(RUG.wide, RUG.deep), colour: '#e3dccf', shade: near }),
    )));
    carpet.castShadow = false;

    // The ceiling, with a hole in it, and the sky above that.
    const roof = boxOf('roof');
    const plate = new THREE.Shape(([[HALL.west, HALL.north], [HALL.east, HALL.north], [HALL.east, HALL.south], [HALL.west, HALL.south]] as const).map(([x, z]) => new THREE.Vector2(x, z)));
    plate.holes.push(new THREE.Path().absarc(OCULUS.x, OCULUS.z, OCULUS.r + 0.1, 0, Math.PI * 2));
    const ceiling = large(new THREE.Mesh(litBy(plan, roof, 'y', 1, new THREE.ShapeGeometry(plate, 64).rotateX(Math.PI / 2)), made({ skin: 'plaster' })));
    ceiling.position.y = HALL.top;
    const sky = large(new THREE.Mesh(new THREE.CircleGeometry(OCULUS.r + 0.05, 72).rotateX(Math.PI / 2), this.above));
    sky.position.set(OCULUS.x, HALL.top + 0.22, OCULUS.z);
    const well = new THREE.Mesh(inward(new THREE.CylinderGeometry(OCULUS.r, OCULUS.r, 0.24, 72, 1, true)), this.well);
    well.position.set(OCULUS.x, HALL.top + 0.12, OCULUS.z);
    scene.add(ceiling, sky, well, this.beam.mesh);

    this.turnedPosts();
    this.shelve(taken);

    // Lamps on the table: green glass over brass, the way banks and libraries had them.
    const shade = (r: number) => {
      const half = new THREE.CylinderGeometry(r, r, 0.3, 28, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      half.scale(1, 1.08, 1);
      const ends = [-1, 1].map((s) => new THREE.CircleGeometry(r, 20, 0, Math.PI).scale(1, 1.08, 1).rotateY((s * Math.PI) / 2).translate(s * 0.15, 0, 0));
      return together([half, ...ends].map((p) => p.toNonIndexed()), [['position', 3], ['normal', 3], ['uv', 2]]);
    };
    const lit = probe('lamp');
    this.shades = made({ skin: { colour: '#1c5a3a', grain: 'mottled', depth: 0.05, gloss: 0.85 }, lit });
    this.inside = made({ colour: '#e9efdf', lit });
    for (const { x, y, z } of LAMPS) {
      for (const [g, m] of [[shade(0.078), this.shades], [inward(shade(0.075)), this.inside]] as const) {
        const it = solid(new THREE.Mesh(g, m));
        it.position.set(x, y - 0.015, z + 0.03);
      }
      const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.12, 6, 12).rotateZ(Math.PI / 2), this.bulb);
      bulb.position.set(x, y + 0.012, z + 0.03);
      scene.add(bulb);
      this.glow.desk.add([x, y - 0.06, z + 0.03], 0.9);
    }

    this.scene.add(this.over());

    // The globes of the chandeliers.
    const globes = CHANDELIERS.flatMap(({ x, y, z }) => Array.from({ length: ARMS }, (_, i) => {
      const a = ((i + 0.5) / ARMS) * Math.PI * 2;
      return [x + Math.cos(a) * REACH, y + 0.085, z + Math.sin(a) * REACH] as const;
    }));
    scene.add(large(new THREE.Mesh(together(globes.map(([x, y, z]) => ball(0.068, 18, 14).translate(x, y, z)), [['position', 3], ['normal', 3]]), this.bulbs)));
    for (const [x, y, z] of globes) this.glow.above.add([x, y, z], 1.15);

    // The globe, with land and sea on it.
    this.globe = solid(new THREE.Mesh(ball(GLOBE.r, 40, 28), made({ map: earth(), lit: probe('globe') })));
    this.globe.position.set(GLOBE.x, GLOBE.y, GLOBE.z);
    this.globe.rotation.set(0.32, -1.5, 0.18);

    this.sign = new Sign(scene, 'TARDIS');
    scene.add(this.clock.group);

    // The last one is so far to the side that nobody would see the light behind it if it opened the other way.
    this.doors = [this.door('workshop', -1), this.door('gym', 1), this.door('music', -1), this.door('finance', 1), this.door('planetarium', -1), this.door('reading', 1), this.door('games', 1)];
  }

  /** A door that stands ajar, with light behind it. It opens for whoever reaches for it, and lets them through. */
  private door(id: DoorId, hinge: 1 | -1): Thing {
    const { x, y } = DOORS[id];
    const leaf = new Door(made, probe(id), { x, y, z: HALL.north - 0.06, wide: DOOR.wide, high: DOOR.high, hinge });
    const behind = this.stage.large(new THREE.Mesh(new THREE.PlaneGeometry(DOOR.wide, DOOR.high), this.beyond));
    behind.position.set(x, y + DOOR.high / 2, HALL.north - DOOR.deep);
    const sign = decal(plan, boxOf(`sign ${id}`), 'Z', [0, 0, 1, 1], 0.002);
    const name = made({ map: gilded(1416, 240, id.toUpperCase(), 156, 14), more: { transparent: true, depthWrite: false } });
    this.signs.push(name);
    // What gets through falls onto the floor, on the side where the door has no hinges.
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.2).translate(-0.2, -1.1, 0).rotateX(-Math.PI / 2), this.spill);
    patch.position.set(x - (hinge * DOOR.wide) / 2, y + 0.009, HALL.north - 0.2);
    this.scene.add(leaf.group, behind, patch, new THREE.Mesh(sign, name));
    const ajar = 0.34;
    let reached = false;
    const open = (t: number) => {
      leaf.open = t;
      patch.scale.x = -hinge * (0.4 + 1.9 * Math.min(1, t));
    };
    open(ajar);
    return {
      id,
      handle: new THREE.Box3(new THREE.Vector3(x - DOOR.wide / 2, y + 0.02, HALL.north), new THREE.Vector3(x + DOOR.wide / 2, y + DOOR.high, HALL.north)),
      reach: (on) => (reached = on),
      update: (_, dt, share, beyond) => {
        // Whoever holds it open, or is on the way through, sees the room itself.
        behind.visible = !beyond;
        const goal = share > 0 ? 1 : reached ? 0.72 : ajar;
        const away = goal - leaf.open;
        if (Math.abs(away) < 0.002) return false;
        open(leaf.open + away * (1 - Math.exp(-dt * (share > 0 ? 4.2 : 6))));
        return true;
      },
    };
  }

  /** The railing: hundreds of posts, turned on the same lathe. */
  private turnedPosts(): void {
    const shape = turned([[0.021, 0], [0.021, 0.05], [0.012, 0.075], [0.017, 0.1], [0.026, 0.19], [0.024, 0.28], [0.012, 0.44], [0.018, 0.5], [0.011, 0.53], [0.02, 0.63], [0.014, 0.7], [0.021, 0.73], [0.021, BALUSTER.high]], this.small ? 6 : 8);
    shape.setAttribute('point', new THREE.InstancedBufferAttribute(new Float32Array(balusters.map((b) => b.spot)), 1));
    const posts = this.stage.solid(new THREE.InstancedMesh(shape, made({ skin: 'walnut', lit: 'copy' }), balusters.length));
    const m = new THREE.Matrix4();
    balusters.forEach(({ at }, i) => posts.setMatrixAt(i, m.makeTranslation(...at)));
    posts.frustumCulled = false;
  }

  /** The light over the niche: a tube on two bent arms. */
  private over(): THREE.Group {
    const { x, y, z, half } = OVER;
    const it = new THREE.Group();
    const back = z - HALL.north;
    const arms = [-1, 1].flatMap((s) => [
      bent([[0, -0.045, -back], [0, 0.02, -back + 0.035], [0, 0.085, -back + 0.13], [0, 0.075, -0.05], [0, 0.012, 0]], 0.0065, 18, 7).translate(s * half * 0.62, 0, 0),
      turned([[0, 0.012], [0.012, 0.011], [0.021, 0.004], [0.023, 0]], 16).rotateX(Math.PI / 2).translate(s * half * 0.62, -0.045, -back),
    ]);
    const ends = [-1, 1].map((s) => ball(0.0275, 14, 10).scale(0.6, 1, 1).translate(s * half, 0, 0));
    const tube = rod([-half, 0, 0], [half, 0, 0], 0.026, 16, 0.026, 1);
    const metal = together([tube, ...ends, ...arms].map((g) => (g.index ? g.toNonIndexed() : g)), [['position', 3], ['normal', 3]]);
    it.add(this.stage.solid(new THREE.Mesh(metal, made({ skin: 'brass', lit: probe('over') }))));
    // It is open below, towards the books.
    it.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.0145, half * 1.92, 4, 10).rotateZ(Math.PI / 2).translate(0, -0.0155, -0.008), this.bulb));
    it.position.set(x, y, z);
    for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) this.glow.desk.add([x + k * half, y - 0.03, z], 0.5);
    return it;
  }

  private shelve(taken: Taken[]): void {
    const { stage } = this;
    const bound = made({ bound: true });
    const lotOf = (shape: THREE.BufferGeometry) => {
      const books = stage.whole(stage.large(stage.solid(new THREE.InstancedMesh(shape, bound, 0))));
      books.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
      return books;
    };
    const [far, near] = [lotOf(bookShape()), lotOf(bookShape(5, 0.03))];
    stage.later(() => {
      const lots = oldBooks(taken);
      put(far, lots.far);
      put(near, lots.near);
    });
  }

  /** Sets the time of day. */
  light(light: Light, sun: Sun): void {
    const { sky, lamps, desk, night } = light;
    const l = air.uLight.value;
    l[0]!.setRGB(...sky);
    // Whatever has been to a wall comes back the colour of wood.
    l[1]!.setRGB(sky[0] * 0.6, sky[1] * 0.53, sky[2] * 0.45);
    l[2]!.setRGB(...lamps);
    l[3]!.setRGB(...desk);
    l[5]!.setRGB(lamps[0] * 0.52, lamps[1] * 0.47, lamps[2] * 0.4);
    this.above.color.setRGB(...light.above);
    this.well.color.setRGB(light.above[0] * 0.75 + 0.02, light.above[1] * 0.6 + 0.014, light.above[2] * 0.42 + 0.01);
    const on = Math.max(...lamps) / 2.6;
    this.bulbs.color.setRGB(0.62, 0.56, 0.46).multiplyScalar(0.25 + 0.75 * sky[1]).lerp(new THREE.Color(2.6, 1.95, 1.15), Math.min(1, on * 1.4));
    this.glow.above.colour.setRGB(0.34, 0.2, 0.085).multiplyScalar(Math.min(1, on));
    this.glow.desk.colour.setRGB(0.2, 0.16, 0.075).multiplyScalar(Math.min(1, desk[0] / 3));
    this.shades.emissive.setRGB(0.012, 0.2, 0.07).multiplyScalar(desk[0] * 0.5);
    this.inside.emissive.setRGB(...desk).multiplyScalar(0.5);
    this.bulb.color.setRGB(...desk).multiplyScalar(1.6).addScalar(0.2);
    this.sign.light(night);
    for (const sign of this.signs) sign.emissive.setRGB(0.1, 0.066, 0.024).multiplyScalar(0.5 + night * 1.2);

    this.stage.shine(light, sun);
    this.beam.set(this.stage.to, light.sun);
    // There is always a light on behind the doors.
    this.beyond.color.setRGB(0.86, 0.56, 0.27).multiplyScalar(0.85 + 0.35 * night);
    this.spill.color.setRGB(0.3, 0.18, 0.075).multiplyScalar(0.8 + 0.2 * night);
  }
}

/** Light that comes through a door which stands ajar: as narrow as the gap where it begins, then wider and softer. */
function wedge(): THREE.CanvasTexture {
  return lettering(256, 256, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 256);
    // Many of them on top of each other, each a bit longer than the one before.
    g.globalCompositeOperation = 'lighter';
    g.filter = 'blur(3px)';
    for (let i = 0; i < 20; i++) {
      const far = 86 + i * 8;
      const fade = g.createLinearGradient(0, 0, 0, far);
      fade.addColorStop(0, 'rgb(255 255 255 / .06)');
      fade.addColorStop(1, 'rgb(255 255 255 / 0)');
      g.fillStyle = fade;
      g.beginPath();
      g.moveTo(138, -10);
      g.lineTo(181, -10);
      g.lineTo(181 + far * 0.2, far);
      g.lineTo(138 - far * 0.42, far);
      g.fill();
    }
  });
}
