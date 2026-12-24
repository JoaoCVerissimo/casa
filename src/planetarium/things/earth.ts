import * as THREE from 'three';
import { lettering } from '../../casa/shell';
import { ball, rod } from '../../casa/shapes';
import { solid } from '../../casa/shadow';
import { land, TURNS } from '../sky/coasts';
import type { Ground, Xyz } from '../sky/heaven';
import { GLOBE } from '../plan';
import { made, probe } from '../stuff';

const RAD = Math.PI / 180;

/** Where a place is on a globe whose north is up: with 0 degrees east to the right, and 90 degrees west in front. */
export const onGlobe = (lat: number, lon: number, r = 1): Xyz => [r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.sin(lat * RAD), -r * Math.cos(lat * RAD) * Math.sin(lon * RAD)];

/** The map on it, in the colours of an old globe that has been around for a while. */
function map(W: number): HTMLCanvasElement {
  const H = W / 2;
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d')!;
  const k = W / 360;
  const sea = g.createLinearGradient(0, 0, 0, H);
  for (const [at, c] of [[0, '#5a7476'], [0.2, '#35575f'], [0.5, '#2c4c57'], [0.8, '#35575f'], [1, '#5a7476']] as const) sea.addColorStop(at, c);
  g.fillStyle = sea;
  g.fillRect(0, 0, W, H);
  const trace = (dx = 0, dy = 0) => {
    g.beginPath();
    for (const line of land)
      for (const turn of TURNS) {
        if (!line.some(([lon]) => Math.abs(lon + turn) < 184)) continue;
        line.forEach(([lon, lat], i) => g[i ? 'lineTo' : 'moveTo']((lon + turn + 180) * k + dx, (90 - lat) * k + dy));
        g.closePath();
      }
  };
  // Every fifteen degrees, and a bit stronger where the sun turns back.
  const line = (a: string, wide: number, lat?: number, lon?: number) => {
    g.fillStyle = a;
    if (lat !== undefined) g.fillRect(0, (90 - lat) * k - wide / 2, W, wide);
    if (lon !== undefined) g.fillRect((lon + 180) * k - wide / 2, 0, wide, H);
  };
  const grid = (a: string) => {
    for (let lat = -75; lat < 90; lat += 15) line(a, k * 0.16, lat);
    for (let lon = -180; lon < 180; lon += 15) line(a, k * 0.16, undefined, lon);
  };
  grid('rgb(226 200 140 / .16)');
  // The water is lighter along the coast, the way engravers did it.
  g.lineJoin = 'round';
  for (const [wide, a] of [[3.4, 0.07], [2.2, 0.09], [1.1, 0.13]] as const) {
    trace();
    g.strokeStyle = `rgb(196 206 180 / ${a})`;
    g.lineWidth = wide * k;
    g.stroke();
  }
  trace();
  const earth = g.createLinearGradient(0, 0, 0, H);
  for (const [at, c] of [[0, '#d9d2be'], [0.11, '#cfc4a4'], [0.2, '#a99a6b'], [0.33, '#a88f5a'], [0.42, '#b79a5e'], [0.5, '#8f8a52'], [0.62, '#ad9258'], [0.76, '#a4905f'], [0.86, '#d9d2be'], [1, '#e2dccb']] as const) earth.addColorStop(at, c);
  g.fillStyle = earth;
  g.fill();
  g.save();
  g.clip();
  grid('rgb(70 44 20 / .12)');
  g.restore();
  trace();
  g.strokeStyle = 'rgb(52 32 16 / .75)';
  g.lineWidth = Math.max(0.8, k * 0.2);
  g.stroke();
  for (const lat of [23.44, -23.44, 0]) line('rgb(206 160 90 / .5)', k * 0.26, lat);
  return canvas;
}

/** The globe. Half of it lies in the dark, and that is the half where it is night. */
export class Earth {
  /** Leans to the side, as the earth does. */
  readonly group = new THREE.Group();
  /** Turns with whoever turns the globe. Whatever goes around the earth is in here as well. */
  readonly ball = new THREE.Group();
  readonly mesh: THREE.Mesh;
  private pen: CanvasRenderingContext2D;
  private day: HTMLCanvasElement;
  private map: THREE.CanvasTexture;
  private dark = NaN;

  constructor(small: boolean) {
    const { x, y, z, r, lean } = GLOBE;
    const W = small ? 1024 : 2048;
    this.day = map(W);
    this.map = lettering(W, W / 2, () => undefined);
    this.pen = (this.map.image as HTMLCanvasElement).getContext('2d')!;
    this.pen.drawImage(this.day, 0, 0);
    this.map.wrapS = THREE.RepeatWrapping;
    this.mesh = solid(new THREE.Mesh(ball(r, small ? 40 : 64, small ? 28 : 44), made({ map: this.map, lit: probe('globe'), skin: { colour: '#ffffff', grain: 'mottled', depth: 0.04, gloss: 0.42 }, colour: '#ffffff' })));
    const pin = solid(new THREE.Mesh(rod([0, -r - 0.05, 0], [0, r + 0.05, 0], 0.0075, 10), made({ skin: 'brass', lit: probe('globe') })));
    this.ball.add(this.mesh);
    this.group.add(this.ball, pin);
    this.group.position.set(x, y, z);
    this.group.rotation.z = -lean;
    this.face(-9);
  }

  /** Which longitude looks to the front. */
  face(lon: number): void {
    this.ball.rotation.y = -Math.PI / 2 - lon * RAD;
  }

  /** Paints the night onto it. The sun stands right above some place on earth. */
  night({ lat, lon }: Ground): boolean {
    // A quarter of a degree is a minute.
    if (Math.abs(lon - this.dark) < 0.5) return false;
    this.dark = lon;
    const { pen: g, day } = this;
    const { width: W, height: H } = day;
    const k = W / 360;
    g.drawImage(day, 0, 0);
    // The edge of the night goes around the globe. From there on it gets dark in small steps, until the sun is 18 degrees below the horizon.
    const flat = Math.tan((Math.abs(lat) < 0.3 ? 0.3 * (Math.sign(lat) || 1) : lat) * RAD);
    for (let deep = 0; deep <= 18; deep += 1.2) {
      g.beginPath();
      const s = Math.sin(deep * RAD);
      const [sl, cl] = [Math.sin(lat * RAD), Math.cos(lat * RAD)];
      const far = lat > 0 ? H : 0;
      g.moveTo(0, far);
      for (let x = 0; x <= 360; x += 2) {
        const h = Math.cos((x - 180 - lon) * RAD);
        // Where the sun is so many degrees below the horizon: sin(lat) sin(s) + cos(lat) cos(s) cos(h) = -sin(deep).
        const [a, b] = [sl, cl * h];
        const whole = Math.hypot(a, b);
        const t = Math.asin(Math.max(-1, Math.min(1, -s / whole)));
        const p = Math.atan2(b, a);
        // Two places on each meridian, but only one of them is on earth.
        const one = [t - p, Math.PI - t - p].map((v) => Math.atan2(Math.sin(v), Math.cos(v)) / RAD).filter((v) => Math.abs(v) <= 90.01);
        const at = deep === 0 ? Math.atan(-h / flat) / RAD : (lat > 0 ? Math.min(...one) : Math.max(...one));
        g.lineTo(x * k, (90 - (Number.isFinite(at) ? at : lat > 0 ? -90 : 90)) * k);
      }
      g.lineTo(W, far);
      g.closePath();
      g.fillStyle = 'rgb(9 13 26 / .052)';
      g.fill();
    }
    this.map.needsUpdate = true;
    return true;
  }
}
