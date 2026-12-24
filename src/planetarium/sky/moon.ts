import { Body, GeoVector, MakeTime } from 'astronomy-engine';
import { bring } from '../../lib/bring';
import type { Xyz } from './heaven';
import moonUrl from './moon.webp?url';

/** What the light does to a ball: the moon, or a planet in a telescope. */

const AU = 149_597_870.7;
const dot = (a: Xyz, b: Xyz): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Xyz, b: Xyz): Xyz => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Xyz): Xyz => a.map((v) => v / Math.hypot(...a)) as Xyz;

/** Which way is right, up, and towards us for somebody who looks that way, with that end of the sky on top. */
export function axes(way: Xyz, top: Xyz): [right: Xyz, up: Xyz, near: Xyz] {
  const k = dot(top, way);
  const up = unit([top[0] - way[0] * k, top[1] - way[1] * k, top[2] - way[2] * k]);
  return [cross(way, up), up, [-way[0], -way[1], -way[2]]];
}
export const seenBy = (some: [Xyz, Xyz, Xyz], it: Xyz): Xyz => some.map((a) => dot(a, it)) as Xyz;

/** Draws the outline of the part that gets no light. The light comes from there: to the right, up, and towards us. */
export function darkSide(g: CanvasRenderingContext2D, r: number, [x, y, near]: Xyz): void {
  // Turned so that the sun is on the right, the edge of the light is half an ellipse.
  g.rotate(-Math.atan2(y, x));
  g.beginPath();
  g.arc(0, 0, r, Math.PI / 2, (Math.PI * 3) / 2);
  g.ellipse(0, 0, Math.abs(near) * r, r, 0, -Math.PI / 2, Math.PI / 2, near > 0);
  g.closePath();
}

/** Where the shadow of the earth is, seen from the middle of the moon, and how wide it is there. In kilometres. */
export function shadow(ms: number): { off: Xyz; wide: number } | null {
  const t = MakeTime(new Date(ms));
  const [moon, sun] = [Body.Moon, Body.Sun].map((b) => GeoVector(b, t, true)).map(({ x, y, z }): Xyz => [x * AU, y * AU, z * AU]) as [Xyz, Xyz];
  const away = Math.hypot(...sun);
  const axis = sun.map((v) => -v / away) as Xyz;
  const along = dot(moon, axis);
  // The air makes the earth a bit larger than it is.
  const wide = 6459 - (along * (695_700 - 6459)) / away;
  const off = axis.map((v, i) => v * along - moon[i]!) as Xyz;
  return along < 0 || Math.hypot(...off) > wide + MOON ? null : { off, wide };
}
/** Half as wide as the moon, in kilometres. */
export const MOON = 1737.4;

let face: ImageBitmap | null = null;
/** Gets the picture of the side of the moon that we see. `scripts/moon.mjs` has drawn it. */
export async function moonComes(): Promise<void> {
  face ??= await createImageBitmap(await (await bring(moonUrl)).blob());
}

/** The moon as it looks at some moment, with its own north on top. */
export class MoonPicture {
  readonly canvas = document.createElement('canvas');
  private g: CanvasRenderingContext2D;

  constructor(readonly size: number) {
    this.canvas.width = this.canvas.height = size;
    this.g = this.canvas.getContext('2d')!;
  }

  /** `way` is where it is, `north` where its own north is, `sun` where the light comes from. */
  draw(way: Xyz, north: Xyz, sun: Xyz, dark: ReturnType<typeof shadow>): void {
    const { g, size } = this;
    const R = size / 2;
    const own = axes(way, north);
    g.clearRect(0, 0, size, size);
    g.save();
    g.translate(R, R);
    g.fillStyle = '#c9c4b6';
    g.beginPath();
    g.arc(0, 0, R - 1, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-atop';
    if (face) g.drawImage(face, -R, -R, size, size);
    if (dark) {
      // What light there is has gone through the air all around the earth, so it is as red as an evening.
      const [x, y] = seenBy(own, dark.off).map((v) => (v / MOON) * R) as Xyz;
      const r = (dark.wide / MOON) * R;
      const red = g.createRadialGradient(x, -y, 0, x, -y, r);
      for (const [at, c] of [[0, 'rgb(46 14 8 / .93)'], [0.7, 'rgb(96 34 16 / .88)'], [0.94, 'rgb(120 60 34 / .8)'], [1, 'rgb(60 48 46 / 0)']] as const) red.addColorStop(at, c);
      g.fillStyle = red;
      g.beginPath();
      g.arc(x, -y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.save();
    darkSide(g, R + 1, seenBy(own, sun));
    g.filter = `blur(${size / 90}px)`;
    // A bit of light from the earth gets to the dark side as well.
    g.fillStyle = 'rgb(10 14 24 / .93)';
    g.fill();
    g.restore();
    g.restore();
  }
}
