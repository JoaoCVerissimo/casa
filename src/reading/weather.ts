import { keep } from '../casa/keep';
import { talk } from '../casa/talk';
import { Crew } from '../lib/crew';
import { SEAM, type Sort } from './noise';
import type { NoiseJobs } from './noise.worker';

/** The fire and the rain, for the ears: who hears them when, and how loud. */

const kept = keep('weather', { fire: false, rain: false }, 'reading');
const crew = new Crew<NoiseJobs>(() => new Worker(new URL('./noise.worker.ts', import.meta.url), { type: 'module' }), 2_000);

class Weather {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private playing = new Map<Sort, GainNode>();
  /** Somebody is in the room. From other rooms, nobody hears it. */
  private here = false;

  constructor() {
    talk.listen(() => this.set());
  }

  on(sort: Sort): boolean {
    return kept[sort];
  }
  turn(sort: Sort, on: boolean): void {
    kept[sort] = on;
    this.set();
  }
  /** Somebody comes in, or leaves. `long` is how long that takes them, in seconds. */
  come(here: boolean, long = 0.6): void {
    if (here === this.here) return;
    this.here = here;
    this.set(long);
  }

  private set(long = 0.8): void {
    const wanted = this.here && (kept.fire || kept.rain);
    if (!wanted && !this.context) return;
    // No browser lets it begin before somebody has touched the page.
    if (!this.touched()) return;
    const context = (this.context ??= new AudioContext());
    if (!this.master) (this.master = new GainNode(context, { gain: 0 })).connect(context.destination);
    // Even if it says that it is running. It may just be about to stop.
    if (wanted) void context.resume().catch(() => undefined);
    // Whoever reads aloud comes first.
    this.master.gain.setTargetAtTime(wanted ? (talk.on ? 0.42 : 1) : 0, context.currentTime, long / 3);
    for (const sort of ['fire', 'rain'] as const) {
      const it = this.playing.get(sort);
      if (kept[sort] && this.here && !it) this.begin(sort);
      it?.gain.setTargetAtTime(kept[sort] ? 1 : 0, context.currentTime, 0.25);
    }
    // A silent fire still costs something.
    clearTimeout(this.rest);
    if (!wanted) this.rest = window.setTimeout(() => void context.suspend().catch(() => undefined), long * 1000 + 1500);
  }
  private rest = 0;

  /** Whether somebody has touched the page. If not, this tries again as soon as they do. */
  private touched(): boolean {
    if (this.felt || navigator.userActivation?.hasBeenActive) return true;
    if (this.felt === null) for (const kind of ['pointerup', 'keydown']) addEventListener(kind, () => {
      this.felt = true;
      this.set();
    }, { once: true });
    this.felt = false;
    return false;
  }
  /** Null as long as nobody has asked. */
  private felt: boolean | null = null;

  private begin(sort: Sort): void {
    const context = this.context!;
    const gain = new GainNode(context, { gain: 0 });
    gain.connect(this.master!);
    this.playing.set(sort, gain);
    crew.do('noise', [sort, context.sampleRate]).then((sides) => {
      const buffer = context.createBuffer(2, sides[0].length, context.sampleRate);
      sides.forEach((all, side) => buffer.copyToChannel(all, side));
      // The end of a round already sounds like its beginning, so the next one goes on after that.
      const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: SEAM, loopEnd: buffer.duration });
      source.connect(gain);
      source.start();
      gain.gain.cancelScheduledValues(0).setValueAtTime(0, context.currentTime).setTargetAtTime(kept[sort] ? 1 : 0, context.currentTime, 0.4);
    }, (why: unknown) => {
      // It is only the weather. Whoever wants it can try again.
      this.playing.delete(sort);
      console.warn(why);
    });
  }
}

export const weather = new Weather();
