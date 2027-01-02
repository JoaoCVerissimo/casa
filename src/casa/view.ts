import * as THREE from 'three';
import { dice } from '../lib/dice';
import type { Sun } from '../lib/sun';
import type { Light, Rgb } from './light';
import type { Vec } from './plan';

/** What the sky does right above the roofs, by how many degrees the sun is up. */
const HORIZON: [height: number, colour: Rgb][] = [[-12, [0.012, 0.022, 0.07]], [-6, [0.17, 0.13, 0.26]], [-2, [0.62, 0.3, 0.26]], [2, [1.05, 0.58, 0.34]], [9, [1.12, 0.88, 0.66]], [22, [0.98, 1.0, 1.02]], [60, [0.86, 1.0, 1.14]]];

/**
 * Roofs, hills and towers. Red says how far away something is, from black for the house across the
 * street to white for the sky. Green is where somebody has a light on, and blue what it is made of:
 * nothing for walls, half for a hill, all of it for a roof.
 */
function drawn(): THREE.CanvasTexture {
  const [W, H] = [2048, 1024];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = 'rgb(255 0 0)';
  g.fillRect(0, 0, W, H);
  const random = dice(1755);
  const tone = (v: number, light = 0, roof = 0) => `rgb(${Math.round(v * 255)} ${Math.round(light * 255)} ${Math.round(roof * 255)})`;
  const hill = (x: number, base: number, waves: [number, number, number][]) => H - waves.reduce((h, [size, long, shift]) => h + size * Math.sin(x / long + shift), base);

  /** A row of houses along a slope, each a bit higher or lower than the next. */
  const row = (depth: number, base: number, waves: [number, number, number][], wide: [number, number], high: [number, number], lit: number) => {
    for (let x = -20; x < W; ) {
      const w = wide[0] + random() * (wide[1] - wide[0]);
      const h = high[0] + random() * (high[1] - high[0]);
      const y = hill(x + w / 2, base, waves);
      const near = depth + (random() - 0.5) * 0.05;
      g.fillStyle = tone(near);
      g.fillRect(x, y - h, w + 1, H);
      // A roof, and sometimes a chimney or a dormer.
      const up = w * (0.16 + random() * 0.16);
      g.fillStyle = tone(near, 0, 1);
      g.beginPath();
      g.moveTo(x - 2, y - h);
      g.lineTo(x + w * (0.3 + random() * 0.4), y - h - up);
      g.lineTo(x + w + 2, y - h);
      g.fill();
      if (random() < 0.5) g.fillRect(x + w * (0.2 + random() * 0.5), y - h - up - w * 0.05, w * 0.07, up);
      // Windows, a few of them lit.
      const s = Math.max(2.4, w * 0.075);
      const across = Math.max(2, Math.floor(w / (s * 3)));
      const down = Math.max(1, Math.floor((h + 60) / (s * 4.2)));
      for (let i = 0; i < across; i++)
        for (let j = 0; j < down; j++) {
          g.fillStyle = random() < lit ? tone(near * 0.8, 0.35 + random() * 0.65) : tone(near * 0.6, 0, 0.25);
          g.fillRect(x + ((i + 0.5) * w) / across - s / 2, y - h + s * 1.4 + j * s * 4.2, s, s * 1.7);
        }
      x += w;
    }
  };
  const ridge = (depth: number, base: number, waves: [number, number, number][]) => {
    g.fillStyle = tone(depth, 0, 0.5);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, hill(x, base, waves));
    g.lineTo(W, H);
    g.fill();
  };

  // Hills on the other side, then the one with the castle on it.
  ridge(0.86, 330, [[34, 300, 0.4], [16, 110, 1.1]]);
  ridge(0.8, 300, [[30, 210, 2.2], [9, 70, 0.3]]);
  const castle: [number, number, number][] = [[62, 330, -1.35], [20, 160, 0.9]];
  ridge(0.66, 330, castle);
  {
    // Walls with teeth, towers, and a few pines in between.
    g.fillStyle = tone(0.6);
    for (let k = 0; k < 9; k++) {
      const x = 850 + k * 44;
      const y = hill(x, 330, castle);
      const tower = k % 2 === 0;
      const [w, h] = [tower ? 26 : 46, tower ? 50 + (k % 3) * 9 : 28];
      g.fillRect(x - w / 2, y - h, w, h + 40);
      for (let t = 0; t < w / 7; t++) if (t % 2 === 0) g.fillRect(x - w / 2 + t * 7, y - h - 6, 7, 8);
    }
    g.fillStyle = tone(0.5, 0, 0.5);
    for (const x of [820, 838, 902, 990, 1078, 1168, 1262, 1284]) {
      const y = hill(x, 330, castle);
      g.beginPath();
      g.ellipse(x, y - 26, 19, 12, 0, 0, 7);
      g.fill();
      g.fillRect(x - 1.5, y - 24, 3, 30);
    }
  }
  row(0.56, 285, [[48, 330, -1.35], [14, 90, 0.2]], [22, 44], [12, 34], 0.16);
  {
    // A church with two towers and a dome.
    g.fillStyle = tone(0.47);
    const [x, y] = [470, H - 268];
    g.fillRect(x - 46, y - 62, 92, 150);
    g.beginPath();
    g.moveTo(x - 24, y - 62);
    g.lineTo(x, y - 84);
    g.lineTo(x + 24, y - 62);
    g.fill();
    for (const s of [-1, 1]) {
      g.fillRect(x + s * 46 - 13, y - 118, 26, 200);
      g.beginPath();
      g.moveTo(x + s * 46 - 14, y - 118);
      g.quadraticCurveTo(x + s * 46 - 10, y - 140, x + s * 46, y - 152);
      g.quadraticCurveTo(x + s * 46 + 10, y - 140, x + s * 46 + 14, y - 118);
      g.fill();
    }
    g.beginPath();
    g.arc(x + 96, y - 40, 40, Math.PI, 0);
    g.fill();
    g.fillRect(x + 56, y - 40, 80, 100);
    g.fillRect(x + 92, y - 96, 8, 22);
    g.fillStyle = tone(0.7);
    for (const s of [-1, 1]) g.fillRect(x + s * 46 - 4, y - 104, 8, 16);
  }
  row(0.42, 222, [[34, 260, 1.9], [10, 80, 0.6]], [36, 72], [20, 48], 0.2);
  row(0.29, 158, [[24, 330, 0.5], [12, 120, 2.6]], [60, 118], [26, 62], 0.2);
  row(0.17, 70, [[20, 420, 2.4], [10, 160, 0.2]], [110, 190], [34, 84], 0.16);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  // Whoever looks all around sees it more than once, every other time the other way around.
  map.wrapS = THREE.MirroredRepeatWrapping;
  return map;
}

let picture: THREE.Texture | undefined;
/** The town, painted once for everybody who has a window. Red is how far away something is, green a lamp, and blue what it is made of. */
export const town = (): THREE.Texture => (picture ??= drawn());

/** Lisbon, the way it looks from the windows in the back of the house. */
export class View {
  readonly mesh: THREE.Mesh;
  private paint = {
    uMap: { value: null as THREE.Texture | null },
    uAbove: { value: new THREE.Color() },
    uLow: { value: new THREE.Color() },
    uWalls: { value: new THREE.Color() },
    uNight: { value: 0 },
  };

  /** What it is painted on, with its middle at `at`. The picture is twice as wide as it is high. */
  constructor(at: Vec, canvas: THREE.BufferGeometry = new THREE.PlaneGeometry(15, 7.5)) {
    this.paint.uMap.value = town();
    const material = new THREE.ShaderMaterial({
      uniforms: this.paint,
      side: THREE.DoubleSide,
      // There is nothing behind it, except for a room that is behind a door and drawn after this one. That one is closer.
      depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
uniform sampler2D uMap;
uniform vec3 uAbove, uLow, uWalls;
uniform float uNight;
varying vec2 vUv;
void main() {
  vec4 at = texture2D(uMap, vUv);
  vec3 sky = mix(uLow, uAbove, smoothstep(.3, .86, vUv.y));
  // Everything far away has the colour of the air in front of it.
  vec3 made = at.b < .4 ? mix(vec3(1.5, 1.32, 1.05), vec3(.5, .42, .36), at.b * 2.5) : at.b < .75 ? vec3(.62, .66, .42) : vec3(1.34, .62, .28);
  // The next house over throws its shadow on the one behind it.
  vec3 c = mix(uWalls * made * (.5 + .5 * at.r), sky, at.r > .98 ? 1. : pow(at.r, 1.35) * .86);
  c += vec3(1.5, .82, .32) * at.g * uNight;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(canvas, material);
    this.mesh.position.set(...at);
    // three.js would paint it first, and then the walls on top of nearly all of it. This way, it only paints what can be seen.
    this.mesh.renderOrder = 1;
  }

  light({ above, sky, night }: Light, { height }: Sun): void {
    const degrees = (height * 180) / Math.PI;
    const next = Math.max(1, Math.min(HORIZON.length - 1, HORIZON.findIndex(([h]) => h > degrees) < 0 ? HORIZON.length - 1 : HORIZON.findIndex(([h]) => h > degrees)));
    const [[low, a], [high, b]] = [HORIZON[next - 1]!, HORIZON[next]!];
    const t = Math.min(1, Math.max(0, (degrees - low) / (high - low)));
    this.paint.uLow.value.setRGB(...(a.map((v, i) => v + (b[i]! - v) * t) as Rgb));
    this.paint.uAbove.value.setRGB(...above);
    this.paint.uWalls.value.setRGB(sky[0] * 0.42 + 0.004, sky[1] * 0.3 + 0.004, sky[2] * 0.22 + 0.006);
    this.paint.uNight.value = night;
  }
}

/**
 * For rooms with windows on more than one side: what is outside goes around the room, from the west to the
 * east. `times` is how often the picture fits into that, so the more it is, the further away everything looks.
 */
export function around(times: number, r = 15.5): THREE.BufferGeometry {
  const high = (Math.PI * r) / times;
  // There is more sky above it, and more of the street below.
  const [below, above] = [0.6, 1.4];
  const g = new THREE.CylinderGeometry(r, r, high * (1 + below + above), 80, 1, true, Math.PI / 2 - 0.5, Math.PI + 1).translate(0, ((above - below) / 2) * high, 0);
  const uv = g.attributes.uv!;
  // The middle of the picture is straight ahead.
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - (uv.getX(i) - 0.5) * ((Math.PI + 1) / (Math.PI * 2)) * times, uv.getY(i) * (1 + below + above) - below);
  return g;
}
