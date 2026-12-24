import * as THREE from 'three';
import { enamel } from '../../casa/gadget';
import { Parts } from '../../casa/parts';
import { ball, rod } from '../../casa/shapes';
import { above, type Path, type Place } from '../live/satellites';
import { GLOBE } from '../plan';
import type { Ground } from '../sky/heaven';
import { made, probe } from '../stuff';
import { type Rgba, Traces } from '../traces';
import { onGlobe } from './earth';

const EARTH = 6371;
/** Where something is that flies that high, as far as the globe goes. */
const onto = ({ lat, lon, high }: Place) => onGlobe(lat, lon, GLOBE.r * (1 + high / EARTH));
/** How much of its way it shows: so many minutes back, and so many ahead. */
const [BACK, AHEAD, STEP] = [48, 96, 1.2];
const LINE: Rgba = [1, 0.8, 0.42, 0.95];
const DOT: Rgba = [1, 0.93, 0.76, 1];

type Kind = 'iss' | 'tiangong' | 'hubble' | 'other';
const kindOf = ({ id }: Path): Kind => (id === 25544 ? 'iss' : id === 48274 ? 'tiangong' : id === 20580 ? 'hubble' : 'other');

/** A small model of what flies there: with its nose to +x, and the earth below it. As large as that, it would be some hundred kilometres long. */
function model(kind: Kind, small: boolean): THREE.Mesh {
  const it = new Parts();
  const [white, gold, dark, steel] = [enamel('#e9e4d8', 0.4), enamel('#b98a3c', 0.6), enamel('#27375c', 0.7), enamel('#9ca1a6', 0.7)];
  const n = small ? 8 : 12;
  if (kind === 'iss') {
    it.box([-0.0008, 0, -0.019], [0.0008, 0.0016, 0.019], steel);
    for (const z of [-0.0172, -0.0118, 0.0118, 0.0172]) for (const s of [-1, 1]) it.box([s * 0.0016, 0.0006, z - 0.0019], [s * 0.0135, 0.0009, z + 0.0019], gold);
    it.add(rod([-0.0095, -0.0016, 0], [0.0075, -0.0016, 0], 0.0016, n), white).add(rod([0.0042, -0.0016, -0.0052], [0.0042, -0.0016, 0.0048], 0.0014, n), white);
    for (const s of [-1, 1]) it.box([-0.0072, -0.0012, s * 0.0012], [-0.0052, -0.001, s * 0.0062], dark);
    for (const s of [-1, 1]) it.box([-0.0012, -0.0036, s * 0.006 - 0.0016], [0.0004, 0.0002, s * 0.006 + 0.0016], white);
  } else if (kind === 'tiangong') {
    it.add(rod([-0.009, 0, 0], [0.007, 0, 0], 0.0018, n), white).add(rod([0.0048, 0, -0.0105], [0.0048, 0, 0.0105], 0.0016, n), white);
    for (const s of [-1, 1]) {
      it.box([-0.005, -0.0002, s * 0.0118], [0.0146, 0.0002, s * 0.0142], dark);
      it.box([-0.0078, -0.0002, s * 0.0024], [-0.0056, 0.0002, s * 0.0092], dark);
    }
  } else if (kind === 'hubble') {
    it.add(rod([-0.0066, 0, 0], [0.0072, 0, 0], 0.0027, n), steel).add(rod([-0.0088, 0, 0], [-0.0064, 0, 0], 0.0033, n), white);
    for (const s of [-1, 1]) it.box([-0.0048, -0.0002, s * 0.0038], [0.0048, 0.0002, s * 0.0076], gold);
    it.add(new THREE.BoxGeometry(0.0004, 0.0052, 0.0052).rotateZ(-0.7).translate(0.0082, 0.0032, 0), steel);
  } else it.add(ball(0.0034, n, 8), white);
  return it.mesh(made({ lit: probe('globe') }));
}

/** Everything that goes around the globe. */
export class Around {
  readonly group = new THREE.Group();
  /** Dots for all of them, and the way of the one that matters. */
  private dots = new Traces(700, 'over', { depthTest: true });
  private way = new Traces(260, 'over', { depthTest: true });
  /** A pin where somebody looks up, and a line around everybody who can see it from there. */
  private ground = new Traces(100, 'over', { depthTest: true });
  private models = new Map<Kind, THREE.Mesh>();
  private paths: Path[] = [];
  first: Path | null = null;
  private drawn = NaN;
  /** Where the first one is. */
  at: Place | null = null;
  private spot: Ground | null = null;

  constructor(private small: boolean) {
    for (const lot of [this.way, this.ground, this.dots]) this.group.add(lot.mesh);
    this.way.mesh.renderOrder = 1;
    this.dots.mesh.renderOrder = 2;
    this.way.knobs.uLater.value = 0.45;
  }

  show(paths: readonly Path[], first: Path | null): void {
    this.paths = [...paths].slice(0, 690);
    this.first = first;
    this.drawn = NaN;
  }
  stand(at: Ground): void {
    this.spot = at;
  }

  /** Puts them where they are at that moment. */
  set(ms: number): void {
    const { dots, way, ground, first } = this;
    dots.many = ground.many = 0;
    for (const it of this.models.values()) it.visible = false;
    this.at = first && above(first, ms);
    const own = first && kindOf(first);
    for (const path of this.paths) {
      if (path === first && own !== 'other') continue;
      const it = above(path, ms);
      if (!it) continue;
      const p = onto(it);
      dots.add(p, p, [0.07, 0.05, 0.04, 0.85], 6.4);
      dots.add(p, p, path === first ? LINE : DOT, path === first ? 5.6 : 3.8);
    }
    if (this.spot) {
      const p = onGlobe(this.spot.lat, this.spot.lon, GLOBE.r * 1.002);
      ground.add(p, p, [0.99, 0.93, 0.8, 1], 8);
      ground.add(p, p, [0.72, 0.13, 0.1, 1], 5.4);
    }
    if (!first || !this.at || !own) {
      way.many = 0;
      return;
    }
    // A quarter of an hour is not much of a difference for the line. It is another one after that.
    if (Number.isNaN(this.drawn) || Math.abs(ms - this.drawn) > 15 * 60_000) {
      this.drawn = ms;
      way.many = 0;
      let last: number[] | null = null;
      for (let m = -BACK; m <= AHEAD; m += STEP) {
        const it = above(first, ms + m * 60_000);
        const p = it && [...onto(it), m];
        const fade = m < 0 ? 1 + m / BACK : 1 - Math.max(0, m - 20) / (AHEAD - 18);
        if (last && p) way.add(last, p, [LINE[0], LINE[1], LINE[2], 0.15 + 0.85 * fade], 1.7);
        last = p;
      }
    }
    way.knobs.uNow.value = (ms - this.drawn) / 60_000;
    // Everybody inside of this line has it above their horizon.
    const { lat, lon, high } = this.at;
    const wide = Math.acos(EARTH / (EARTH + high));
    const up = new THREE.Vector3(...onGlobe(lat, lon));
    const side = new THREE.Vector3(0, 1, 0).cross(up).normalize();
    const fore = up.clone().cross(side);
    const ring = Array.from({ length: 73 }, (_, i) => {
      const a = (i / 72) * Math.PI * 2;
      return up.clone().multiplyScalar(Math.cos(wide)).addScaledVector(side, Math.sin(wide) * Math.cos(a)).addScaledVector(fore, Math.sin(wide) * Math.sin(a)).multiplyScalar(GLOBE.r * 1.003).toArray();
    });
    for (let i = 0; i < 72; i += 2) ground.add(ring[i]!, ring[i + 1]!, [1, 0.88, 0.62, 0.6], 1.2);

    let it = this.models.get(own);
    if (!it) {
      this.models.set(own, (it = model(own, this.small)));
      it.matrixAutoUpdate = false;
      this.group.add(it);
    }
    it.visible = true;
    // It lies on its way, with the earth below.
    const soon = above(first, ms + 20_000);
    const p = new THREE.Vector3(...onto(this.at));
    const y = p.clone().normalize();
    const x = new THREE.Vector3(...onto(soon ?? this.at)).sub(p);
    if (x.lengthSq() < 1e-12) x.copy(side);
    x.addScaledVector(y, -x.dot(y)).normalize();
    it.matrix.makeBasis(x, y, x.clone().cross(y)).scale(new THREE.Vector3(1.5, 1.5, 1.5)).setPosition(p);
    it.matrixWorldNeedsUpdate = true;
  }
}
