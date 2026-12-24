import { type Rgba, Traces } from '../traces';
import type { Xyz } from '../sky/heaven';

const PIECES = 5;
const dot = (a: Xyz, b: Xyz) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Xyz): Xyz => a.map((v) => v / Math.hypot(...a)) as Xyz;
/** What is left of a way if one takes out all of another one. */
const beside = (a: Xyz, b: Xyz): Xyz => {
  const k = dot(a, b);
  return unit([a[0] - b[0] * k, a[1] - b[1] * k, a[2] - b[2] * k]);
};
/** So far from one point of the sky towards another, in radians. */
const along = (a: Xyz, way: Xyz, far: number): Xyz => a.map((v, i) => v * Math.cos(far) + way[i]! * Math.sin(far)) as Xyz;

/** Where in the sky one of them begins, which way it goes, how far, and for how long. */
interface Flight {
  from: Xyz;
  way: Xyz;
  long: number;
  time: number;
  bright: number;
}

/**
 * Shooting stars. There is not much to them: a grain of dust that burns up in less than a second. In a shower, all of
 * them seem to come from the same place.
 */
export class Meteors {
  readonly traces = new Traces(PIECES, 'add');
  private on: Flight | null = null;
  private gone = 0;

  constructor(private r: number) {
    this.traces.many = 0;
  }

  get flying(): boolean {
    return !!this.on;
  }

  /** One of them, somewhere around that point of the sky. */
  fly(around: Xyz, home: Xyz | null, random = Math.random): void {
    const any = (): Xyz => unit([random() - 0.5, random() - 0.5, random() - 0.5]);
    const from = along(around, beside(any(), around), 0.42 * Math.sqrt(random()));
    // Away from where they all come from, or anywhere.
    const way = home && dot(from, home) < 0.995 ? beside(from.map((v, i) => v * dot(from, home) - home[i]!) as Xyz, from) : beside(any(), from);
    this.on = { from, way, long: 0.14 + random() * 0.24, time: 0.34 + random() * 0.5, bright: 0.55 + random() * 0.45 };
    this.gone = 0;
  }

  /** True while there is something to see. */
  update(dt: number): boolean {
    const { on, traces, r } = this;
    if (!on) return false;
    this.gone += dt;
    const t = this.gone / on.time;
    traces.many = 0;
    if (t >= 1.25) {
      this.on = null;
      return true;
    }
    const head = Math.min(1, t) * on.long;
    const tail = Math.max(0, t - 0.42) * on.long * (1 / 0.83);
    const light = on.bright * Math.min(1, t * 6) * (1 - Math.max(0, t - 0.72) / 0.53);
    for (let i = 0; i < PIECES; i++) {
      const [a, b] = [i, i + 1].map((k) => along(on.from, on.way, tail + ((head - tail) * k) / PIECES).map((v) => v * r));
      const paint: Rgba = [0.92, 0.96, 1, light * ((i + 1) / PIECES) ** 2];
      traces.add(a!, b!, paint, -(0.7 + (1.9 * (i + 1)) / PIECES));
    }
    return true;
  }

  stop(): void {
    this.on = null;
    this.traces.many = 0;
  }
}
