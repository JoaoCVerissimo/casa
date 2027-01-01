import * as THREE from 'three';
import { lettersFor } from '../../casa/dom';
import { Parts } from '../../casa/parts';
import { rod, sawn, turned } from '../../casa/shapes';
import { enamel, glass, Spring, type Gadget } from '../../casa/gadget';
import { made, probe } from '../stuff';

/** What to print next. */
export type TickerNews = { print: string };

const PAPER = 0.036;
/** Pixels of tape per metre. */
const FINE = 1700;

const gear = (r: number, teeth: number, thick: number): THREE.BufferGeometry => {
  const rim: [number, number][] = [];
  for (let i = 0; i < teeth; i++)
    for (const [t, out] of [[0, 0.9], [0.2, 1], [0.5, 1], [0.7, 0.9]] as const) {
      const a = ((i + t) / teeth) * Math.PI * 2;
      rim.push([Math.cos(a) * r * out, Math.sin(a) * r * out]);
    }
  const shape = new THREE.Shape(rim.map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    shape.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.2, 0, Math.PI * 2));
  }
  return new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -thick / 2);
};

/** A stock ticker under a glass dome. It prints what bitcoin costs onto a paper tape, the way it was done for shares in 1900. */
export function bitcoin(): Gadget<TickerNews> {
  const group = new THREE.Group();
  const lit = probe('bitcoin');
  const skin = made({ lit });
  const still = new Parts();
  still.add(turned([[0.17, 0], [0.174, 0.012], [0.164, 0.02], [0.168, 0.034], [0.158, 0.046], [0.146, 0.05], [0, 0.05]], 48), 'walnut', 0);
  still.add(turned([[0.142, 0.05], [0.142, 0.06], [0.132, 0.062], [0, 0.062]], 48), 'brass');
  // The frame, two coils that pull the hammer, and the spool the paper comes from.
  for (const x of [-0.052, 0.052]) {
    still.box([x - 0.006, 0.06, -0.05], [x + 0.006, 0.3, 0.03], 'brass');
    still.add(turned([[0.004, 0], [0.01, 0.006], [0.006, 0.014], [0, 0.02]], 12).translate(x, 0.3, -0.01), 'brass');
  }
  still.box([-0.06, 0.29, -0.05], [0.06, 0.302, 0.03], 'brass');
  for (const x of [-0.026, 0.026]) {
    still.add(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 20).translate(x, 0.102, -0.02), enamel('#7a2c1e', 0.3));
    for (const y of [0.07, 0.134]) still.add(new THREE.CylinderGeometry(0.0235, 0.0235, 0.006, 20).translate(x, y, -0.02), 'iron');
  }
  still.add(rod([-0.1, 0.23, -0.012], [0.1, 0.23, -0.012], 0.005, 10), 'steel');
  still.add(rod([-0.08, 0.166, 0.02], [0.08, 0.166, 0.02], 0.004, 10), 'steel');
  for (const [x, y] of [[-0.09, 0.06], [0.09, 0.06]] as const) still.add(rod([x, y, -0.012], [x, 0.235, -0.012], 0.005, 10), 'brass');
  group.add(still.mesh(skin));

  // Everything that turns.
  const wheel = new THREE.Group();
  wheel.position.set(0, 0.23, -0.012);
  const w = new Parts();
  w.add(gear(0.05, 26, 0.006).rotateY(Math.PI / 2).translate(-0.07, 0, 0), 'brass');
  w.add(gear(0.036, 18, 0.006).rotateY(Math.PI / 2).translate(0.07, 0, 0), 'brass');
  for (const x of [-0.018, 0.018]) w.add(sawn(Array.from({ length: 60 }, (_, i): [number, number] => [Math.cos((i / 60) * Math.PI * 2) * (i % 2 ? 0.043 : 0.0405), Math.sin((i / 60) * Math.PI * 2) * (i % 2 ? 0.043 : 0.0405)]), 0.014).rotateY(Math.PI / 2).translate(x, 0, 0), 'steel');
  wheel.add(w.mesh(skin));
  const spool = new THREE.Group();
  spool.position.set(0, 0.11, 0.045);
  const s = new Parts();
  s.add(new THREE.CylinderGeometry(0.034, 0.034, PAPER, 30).rotateZ(Math.PI / 2), 'paper');
  for (const x of [-0.021, 0.021]) s.add(gear(0.042, 3, 0.003).rotateY(Math.PI / 2).translate(x, 0, 0), 'brass');
  spool.add(s.mesh(skin));
  group.add(wheel, spool);

  // The tape: up from the wheel, out through a slot in the glass, and down onto the bench.
  const way = new THREE.CatmullRomCurve3(
    [[0, 0.188, 0.016], [0, 0.183, 0.06], [0, 0.172, 0.11], [0, 0.146, 0.155], [0, 0.09, 0.19], [0.004, 0.034, 0.216], [0.014, 0.004, 0.25], [0.032, 0.0025, 0.29], [0.052, 0.012, 0.33], [0.066, 0.034, 0.352], [0.076, 0.056, 0.342], [0.084, 0.056, 0.316], [0.094, 0.03, 0.302], [0.108, 0.006, 0.32], [0.128, 0.002, 0.36]].map((p) => new THREE.Vector3(...(p as [number, number, number]))),
  );
  const long = way.getLength();
  const steps = 140;
  const [place, uv, index]: number[][] = [[], [], []];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const at = way.getPointAt(t);
    const along = way.getTangentAt(t);
    const side = new THREE.Vector3(-along.z, 0, along.x).setY(0);
    side.set(1, 0, 0).addScaledVector(along, -along.x).normalize();
    for (const k of [-1, 1]) {
      place!.push(at.x + (side.x * k * PAPER) / 2, at.y + (side.y * k * PAPER) / 2, at.z + (side.z * k * PAPER) / 2);
      uv!.push(t, k < 0 ? 0 : 1);
    }
    if (i < steps) index!.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(place!, 3));
  ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(uv!, 2));
  ribbon.setIndex(index!);
  ribbon.computeVertexNormals();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(long * FINE);
  canvas.height = Math.round(PAPER * FINE);
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#f2e7cd';
  g.fillRect(0, 0, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = THREE.ClampToEdgeWrapping;
  const tape = new THREE.Mesh(ribbon, made({ map, lit, more: { side: THREE.DoubleSide } }));
  tape.castShadow = tape.receiveShadow = true;
  group.add(tape);

  const dome = new THREE.Mesh(turned([[0.132, 0.062], [0.132, 0.33], [0.126, 0.375], [0.108, 0.415], [0.078, 0.444], [0.04, 0.459], [0.012, 0.462], [0.008, 0.468], [0.016, 0.48], [0.012, 0.492], [0, 0.496]], 56), glass(made, probe('bitcoin')));
  dome.renderOrder = 2;
  group.add(dome);

  /** Metres of tape that still have to come out. */
  let due = 0;
  const spin = new Spring(0, 2.4);
  const feed = (text: string) => {
    g.font = `600 ${Math.round(canvas.height * 0.7)}px "EB Garamond Variable", Garamond, serif`;
    const wide = Math.ceil(g.measureText(text).width) + canvas.height;
    // What has been printed moves on, and the new price goes where the wheel is.
    g.drawImage(canvas, wide, 0);
    g.fillStyle = '#f2e7cd';
    g.fillRect(0, 0, wide, canvas.height);
    g.fillStyle = '#2a1a10';
    g.textBaseline = 'middle';
    g.fillText(text, canvas.height * 0.5, canvas.height * 0.52);
    map.needsUpdate = true;
    due += wide / canvas.width;
    spin.speed = Math.min(26, spin.speed + 9);
  };
  lettersFor('600 60px "EB Garamond Variable"', 'BTC').then(() => {
    // This has been there for a while, so nothing turns.
    ['BTC', '1900', 'BTC', '·', 'BTC'].forEach(feed);
    [due, spin.speed] = [1e-4, 0];
  }, () => undefined);

  return {
    group,
    look: { at: [0.02, 0.23, 0.06], wide: 0.42, high: 0.56, nod: 0.2 },
    reach: (on) => on && (spin.speed = Math.max(spin.speed, 14)),
    hear: ({ print }) => feed(print),
    update(_, dt) {
      const moving = spin.step(dt);
      wheel.rotation.x = -spin.at;
      spool.rotation.x = spin.at * 0.6;
      if (due > 0) due = Math.max(0, due - Math.max(due * 5, 0.06) * dt);
      map.offset.x = due;
      return moving || due > 0;
    },
  };
}
