import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import type { Stuff } from '../../casa/material';
import { casts, solid } from '../../casa/shadow';
import { lettering } from '../../casa/shell';
import { made, probe } from '../stuff';
import { SET } from '../plan';
import { doily } from './doily';

/** What the front of the set looks like, in its own small units. */
export interface Drawing {
  glass: [wide: number, high: number];
  /** The black edge around the glass, and the red around that. */
  rim: number;
  side: number;
  top: number;
  /** The strip underneath, with the name and the switch. */
  panel: number;
  corners: [top: number, bottom: number, glass: number];
  switch: [wide: number, high: number];
  /** How wide the whole thing is in metres. */
  metres: number;
}

export const WIDE: Drawing = { glass: [777, 583], rim: 13, side: 42, top: 50, panel: 68, corners: [44, 30, 40], switch: [58, 44], metres: 1.06 };
/** A phone held upright gets a squarer one with less around it. */
export const TALL: Drawing = { glass: [346, 367], rim: 7, side: 9, top: 9, panel: 40, corners: [28, 20, 18], switch: [44, 24], metres: 0.86 };

export const FEET = 18;
export const outside = (d: Drawing): [wide: number, high: number] => [
  d.glass[0] + (d.rim + d.side) * 2,
  d.top + d.rim * 2 + d.glass[1] + d.panel,
];
/** The middle of the switch, from the left and from the top. */
export const switchAt = (d: Drawing): [x: number, y: number] => {
  const [wide, high] = outside(d);
  return [wide - d.side - 14 - d.switch[0] / 2, high - d.panel / 2 - 3];
};

/** How far forward the front is, and how far the glass lies behind it. */
const FRONT = SET.deep / 2;
const SUNK = 0.01;
/** What its name is written in, and what it is written in until that font is here. */
const [LETTERS, PLAIN] = ['"Archivo Variable", Archivo, sans-serif', 'Archivo, sans-serif'];
const STANDBY = new THREE.Color(3.2, 0.24, 0.16);
const RUNNING = new THREE.Color(0.2, 2.6, 0.55);

function rounded(wide: number, high: number, top: number, bottom = top): THREE.Shape {
  const s = new THREE.Shape();
  const [x, y] = [wide / 2, high / 2];
  s.moveTo(-x + bottom, -y).lineTo(x - bottom, -y).quadraticCurveTo(x, -y, x, -y + bottom);
  s.lineTo(x, y - top).quadraticCurveTo(x, y, x - top, y);
  s.lineTo(-x + top, y).quadraticCurveTo(-x, y, -x, y - top);
  s.lineTo(-x, -y + bottom).quadraticCurveTo(-x, -y, -x + bottom, -y);
  return s;
}

/** The front, painted: enamel, the name, and holes for the sound to come out of. */
function front(d: Drawing, letters: string): THREE.CanvasTexture {
  const [wide, high] = outside(d);
  const scale = 2048 / wide;
  return lettering(2048, Math.round(high * scale), (g) => {
    g.scale(scale, scale);
    const enamel = g.createLinearGradient(0, 0, 0, high);
    for (const [at, c] of [[0, '#ff7a55'], [0.05, '#e84d35'], [0.5, '#cf3a2e'], [0.9, '#a62b2b'], [1, '#8a2129']] as const) enamel.addColorStop(at, c);
    g.fillStyle = enamel;
    g.fillRect(0, 0, wide, high);
    // The glass sits in a dent, and the dent has a shadow.
    const [x, y, w, h] = [d.side, d.top, d.glass[0] + d.rim * 2, d.glass[1] + d.rim * 2];
    g.save();
    g.shadowColor = 'rgb(50 4 18 / 0.75)';
    g.shadowBlur = d.rim * 1.5 * scale;
    g.fillStyle = '#4d0d1c';
    g.beginPath();
    g.roundRect(x - d.rim * 0.3, y - d.rim * 0.3, w + d.rim * 0.6, h + d.rim * 0.6, d.corners[2] + d.rim);
    g.fill();
    g.restore();
    const middle = high - d.panel / 2 - 3;
    const size = d.panel * 0.4;
    g.font = `800 ${size}px ${letters}`;
    g.fontStretch = 'expanded';
    g.letterSpacing = `${-size * 0.03}px`;
    g.textBaseline = 'middle';
    g.fillStyle = 'rgb(60 0 10 / 0.7)';
    g.fillText('casa', d.side + 14, middle - 1.2);
    g.fillStyle = '#ffd9c4';
    g.fillText('casa', d.side + 14, middle);
    const from = d.side + 14 + g.measureText('casa').width + 24;
    const to = wide - d.side - 14 - d.switch[0] - 44;
    g.fillStyle = '#3b0a16';
    const rows = d.panel > 50 ? 3 : 2;
    for (let i = 0; from + i * 10 < to; i++) {
      for (let k = 0; k < rows; k++) {
        g.beginPath();
        g.arc(from + i * 10, middle + (k - (rows - 1) / 2) * 9, 2.6, 0, 7);
        g.fill();
      }
    }
  });
}

function lace(): THREE.CanvasTexture {
  const size = 1024;
  return lettering(size, size, (g) => {
    const { cloth, thread } = doily();
    g.translate(size / 2, size / 2);
    g.scale(size / 204, size / 204);
    g.fillStyle = 'rgb(255 255 255 / 0.36)';
    g.fill(new Path2D(cloth));
    g.strokeStyle = '#fff';
    g.lineWidth = 1.25;
    g.stroke(new Path2D(thread));
  });
}

/** What a tube looks like that has not been on yet: dark glass, with the lamp behind you in it. The last lines of the shader in `tube.ts` draw the same. */
const cold = () => lettering(128, 96, (g) => {
  g.fillStyle = 'rgb(7 7 11)';
  g.fillRect(0, 0, 128, 96);
  g.translate(128 * 0.2, 96 * 0.17);
  g.scale(1, 0.6);
  const lamp = g.createRadialGradient(0, 0, 0, 0, 0, 40);
  for (const [at, a] of [[0, 1], [0.25, 0.84], [0.5, 0.5], [0.75, 0.16], [1, 0]] as const) lamp.addColorStop(at, `rgb(20 19 26 / ${a})`);
  g.fillStyle = lamp;
  g.fillRect(-128, -192, 384, 576);
});

/** The television, standing on its own feet. Its picture is whatever is on `screen`. */
export class TelevisionSet {
  readonly group = new THREE.Group();
  /** What a hand would reach for: the set without its antenna. */
  readonly body = new THREE.Box3();
  private picture: THREE.CanvasTexture;
  private cabinet?: Stuff;
  private lettered = false;
  /** Its picture brings its own light. */
  private glass = new Bright({ map: cold(), print: true });
  private light = new Bright({ color: STANDBY });
  private halo: Bright;
  private parts: THREE.Object3D[] = [];
  private drawing: Drawing = WIDE;
  private size = '';

  constructor(private screen: HTMLCanvasElement) {
    const { group } = this;
    group.position.set(SET.x, SET.stand, SET.z);
    group.rotation.y = SET.turn;

    this.picture = new THREE.CanvasTexture(screen);
    this.picture.colorSpace = THREE.SRGBColorSpace;
    this.picture.generateMipmaps = true;
    this.picture.minFilter = THREE.LinearMipmapLinearFilter;
    this.halo = new Bright({
      color: STANDBY,
      faces: true,
      map: lettering(64, 64, (g) => {
        const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        for (const [at, a] of [[0, 1], [0.18, 0.5], [0.45, 0.12], [1, 0]] as const) glow.addColorStop(at, `rgb(255 255 255 / ${a})`);
        g.fillStyle = glow;
        g.fillRect(0, 0, 64, 64);
      }),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    this.build(WIDE);
  }

  /** Metres in one unit of the drawing. */
  get unit(): number {
    return this.drawing.metres / outside(this.drawing)[0];
  }

  /** The middle of the glass, in the room. */
  get middle(): THREE.Vector3 {
    const d = this.drawing;
    const up = FEET + d.panel + d.rim + d.glass[1] / 2;
    return this.group.localToWorld(new THREE.Vector3(0, up * this.unit, FRONT - SUNK));
  }

  build(d: Drawing): void {
    this.drawing = d;
    for (const p of this.parts) {
      p.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      p.removeFromParent();
    }
    this.parts = [];
    const { group, unit: u } = this;
    group.updateMatrixWorld(true);
    const [wide, high] = outside(d).map((v) => v * u) as [number, number];
    const foot = FEET * u;
    const lit = probe('set');
    const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => {
      o.position.set(x, y, z);
      group.add(solid(o));
      this.parts.push(o);
      return o;
    };

    // The cabinet, with a hole in it for the tube.
    const bevel = 0.011;
    const outline = rounded(wide, high, d.corners[0] * u, d.corners[1] * u);
    const well = [(d.glass[0] + d.rim * 2) * u, (d.glass[1] + d.rim * 2) * u] as const;
    const wellUp = (d.panel + d.rim + d.glass[1] / 2) * u;
    outline.holes.push(new THREE.Path(rounded(well[0], well[1], (d.corners[2] + d.rim * 0.5) * u).getPoints(10).map((p) => p.add(new THREE.Vector2(0, wellUp - high / 2)))));
    const deep = 0.3;
    const shell = new THREE.ExtrudeGeometry(outline, { depth: deep - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: 12 });
    const at = shell.attributes.position!;
    const uv = shell.attributes.uv!;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / wide + 0.5, at.getY(i) / high + 0.5);
    this.cabinet?.map?.dispose();
    this.cabinet = made({ map: front(d, this.lettered ? LETTERS : PLAIN), lit });
    add(new THREE.Mesh(shell, this.cabinet), 0, foot + high / 2, FRONT - deep + bevel);

    // What is behind it: the neck of the tube, in a box of its own.
    const back = new THREE.ExtrudeGeometry(rounded(wide * 0.72, high * 0.74, 0.05), { depth: 0.2, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 3 });
    add(new THREE.Mesh(back, made({ colour: '#5d1a24', lit })), 0, foot + high * 0.48, FRONT - deep - 0.22);

    add(new THREE.Mesh(new THREE.PlaneGeometry(well[0] + 0.02, well[1] + 0.02), made({ colour: '#0b0910', lit })), 0, foot + wellUp, FRONT - 0.017);
    const pane = new THREE.ShapeGeometry(rounded(d.glass[0] * u, d.glass[1] * u, d.corners[2] * u), 12);
    const p = pane.attributes.position!;
    for (let i = 0; i < p.count; i++) pane.attributes.uv!.setXY(i, p.getX(i) / (d.glass[0] * u) + 0.5, p.getY(i) / (d.glass[1] * u) + 0.5);
    const glass = add(new THREE.Mesh(pane, this.glass), 0, foot + wellUp, FRONT - SUNK);
    glass.castShadow = false;
    // When the canvas gets another size, its copy has to start over.
    glass.onBeforeRender = () => {
      const size = `${this.screen.width} ${this.screen.height}`;
      if (size === this.size) return;
      this.size = size;
      this.picture.dispose();
      this.picture.needsUpdate = true;
    };

    // The switch, and the light that says it is waiting.
    const [sx, sy] = switchAt(d);
    const knob = new THREE.ExtrudeGeometry(rounded(d.switch[0] * u, d.switch[1] * u, (d.switch[1] / 2) * u), { depth: 0.006, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 4 });
    const x = sx * u - wide / 2;
    const y = foot + high - sy * u;
    add(new THREE.Mesh(knob, made({ colour: '#f3e4d6', lit })), x, y, FRONT);
    const lamp = x - (d.switch[0] / 2 + 16) * u;
    add(new THREE.Mesh(new THREE.CircleGeometry(4.2 * u, 20), this.light), lamp, y, FRONT + 0.002);
    const halo = add(new THREE.Mesh(new THREE.PlaneGeometry(), this.halo), lamp, y, FRONT + 0.012);
    halo.scale.setScalar(0.085);
    halo.castShadow = false;

    for (const end of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(74 * u, foot, 0.24), made({ colour: '#2a1720', lit })), end * wide * 0.33, foot / 2, FRONT - 0.17);

    // The doily: most of it lies on top, and the front of it hangs over the edge, seen a bit from above.
    const cloth = (strong: number) =>
      made({ map: lace(), lit, colour: new THREE.Color().setScalar(strong), more: { transparent: true, depthWrite: false } });
    const radius = Math.min(0.265, wide * 0.29);
    const hung = Math.min(0.07, (d.top + d.rim) * u * 0.93);
    const fold = 0.42;
    const piece = (from: number, to: number, long: number) => {
      const g = new THREE.PlaneGeometry(radius * 2, long);
      const v = (t: number) => 0.5 - t / 2;
      g.attributes.uv!.setXY(0, 0, v(from)).setXY(1, 1, v(from)).setXY(2, 0, v(to)).setXY(3, 1, v(to));
      return g;
    };
    const top = foot + high;
    const lying = (1 + fold) * radius;
    add(new THREE.Mesh(piece(fold, 1, hung), cloth(2.1)), 0, top + 0.003 - hung / 2, FRONT + 0.003).castShadow = false;
    add(new THREE.Mesh(piece(-1, fold, lying).rotateX(-Math.PI / 2), cloth(1.25)), 0, top + 0.003, FRONT + 0.003 - lying / 2).castShadow = false;

    // The indoor antenna, which never quite worked.
    const steel = made({ colour: '#8f8b9b', lit });
    const base = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.034, 28), made({ colour: '#2b2533', lit })), 0, top + 0.02, FRONT - 0.17);
    for (const [lean, long] of [[-0.66, 0.62], [0.5, 0.7]] as const) {
      const rod = casts(new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0034, long, 8).translate(0, long / 2, 0), steel));
      rod.rotation.set(-0.12, 0, -lean);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 10), steel);
      tip.position.y = long;
      rod.add(tip);
      base.add(rod);
    }

    this.body.makeEmpty();
    for (const sx of [-1, 1]) for (const z of [FRONT, FRONT - deep]) for (const y of [0, top]) this.body.expandByPoint(group.localToWorld(new THREE.Vector3((sx * wide) / 2, y, z)));
  }

  /** From across the room nobody can tell what its name is written in, so the right letters only come once somebody gets near. */
  async letters(): Promise<void> {
    if (this.lettered) return;
    await document.fonts.load(`800 30px ${LETTERS}`, 'casa');
    if (this.lettered) return;
    this.lettered = true;
    this.cabinet!.map!.dispose();
    this.cabinet!.map = front(this.drawing, LETTERS);
  }

  /** The picture changed, and somebody can see it. */
  refresh(): void {
    this.glass.map = this.picture;
    this.picture.needsUpdate = true;
  }

  /** `on` decides the colour of the little light. `strong` makes it glow. */
  lamp(on: boolean, strong: boolean): void {
    this.light.color.copy(on ? RUNNING : STANDBY);
    this.halo.color.copy(this.light.color).multiplyScalar(strong ? 0.9 : 0.36);
  }
}
