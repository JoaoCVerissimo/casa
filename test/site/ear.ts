import type { Page } from '@playwright/test';

/**
 * Hears what comes out of the loudspeakers. Whatever a page connects to them goes through here as well, so a
 * test does not have to believe what the page says about itself: it can measure the note, and how loud it is.
 * Tests that use it are marked with `@heard`, so that they have the computer to themselves.
 */
export interface Ear {
  /** Only while this is on, anything is kept. */
  on: boolean;
  air: AudioContext | null;
  /** Pieces of sound, with the moment each of them began, on the clock that sounds are played by. */
  pieces: { at: number; data: Float32Array }[];
}
export interface Heard {
  rate: number;
  /** When it began, in seconds. */
  at: number;
  /** When its beginning left the loudspeakers, on the clock of the page, in milliseconds. */
  when: number;
  data: Float32Array;
}

/** Puts the ear in place. It has to be there before the page makes any sound. */
export async function listen(page: Page): Promise<void> {
  // Without a graphics card the computer draws and listens with the same two hands, and drops pieces of the sound. What the room looks like does not matter here.
  if (process.env.CI) await page.addInitScript(() => {
    for (const draw of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced'] as const) WebGL2RenderingContext.prototype[draw] = () => {};
  });
  await page.addInitScript(() => {
    const ear: Ear = { on: false, air: null, pieces: [] };
    window.ear = ear;
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode, output?: number, input?: number) => AudioNode;
    const own = new WeakMap<BaseAudioContext, GainNode>();
    // An old kind of node, and Chrome would like to see something newer. But that has a thread of its own, and starting it makes everybody else stumble.
    const tap = (air: AudioContext) => {
      const way = new GainNode(air, { channelCount: 1, channelCountMode: 'explicit' });
      const both = new ChannelMergerNode(air, { numberOfInputs: 2 });
      // Next to the sound runs the time, so that every piece knows when it was.
      const time = new ConstantSourceNode(air, { offset: 0 });
      time.offset.setValueAtTime(0, 0);
      time.offset.linearRampToValueAtTime(3600, 3600);
      time.start();
      const node = air.createScriptProcessor(8192, 2, 1);
      node.onaudioprocess = ({ inputBuffer: it }) => {
        ear.air = air;
        if (ear.on) ear.pieces.push({ at: it.getChannelData(1)[0]!, data: it.getChannelData(0).slice() });
      };
      connect.call(way, both, 0, 0);
      connect.call(time, both, 0, 1);
      connect.call(both, node);
      // It says nothing itself, but nobody asks whoever is not connected.
      connect.call(node, air.destination);
      return way;
    };
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode | AudioParam, ...more: number[]) {
      if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        if (!own.has(this.context)) own.set(this.context, tap(this.context));
        connect.call(this, own.get(this.context)!);
      }
      return connect.call(this, to as AudioNode, ...more);
    } as typeof AudioNode.prototype.connect;
  });
}

/** Everything there is to hear in the next so many seconds, while something else may happen. */
export async function hear(page: Page, seconds: number, during?: () => Promise<unknown>): Promise<Heard> {
  await page.evaluate(() => Object.assign(window.ear, { on: true, pieces: [] }));
  await during?.();
  const got = await page.evaluate(async (seconds) => {
    const { ear } = window;
    const long = () => ear.pieces.reduce((n, { data }) => n + data.length, 0) / (ear.air?.sampleRate ?? 1);
    const until = performance.now() + seconds * 1000 + 8000;
    while (long() < seconds && performance.now() < until) await new Promise((done) => setTimeout(done, 40));
    ear.on = false;
    // Every piece goes where it belongs. What is missing in between is silence.
    const { air } = ear;
    const pieces = ear.pieces.sort((a, b) => a.at - b.at);
    const [first, last] = [pieces[0], pieces.at(-1)];
    if (!air || !first || !last) return { rate: 48_000, at: 0, when: 0, gap: 0, data: '' };
    const rate = air.sampleRate;
    const { contextTime = 0, performanceTime = 0 } = air.getOutputTimestamp();
    const whole = new Float32Array(Math.round((last.at - first.at) * rate) + last.data.length);
    let [gap, next] = [0, first.at];
    for (const { at, data } of pieces) {
      whole.set(data, Math.round((at - first.at) * rate));
      gap = Math.max(gap, at - next);
      next = at + data.length / rate;
    }
    const all = new Uint8Array(whole.buffer);
    let text = '';
    for (let i = 0; i < all.length; i += 0x8000) text += String.fromCharCode(...all.subarray(i, i + 0x8000));
    return { rate, at: first.at, when: performanceTime + (first.at - contextTime) * 1000, gap, data: btoa(text) };
  }, seconds);
  if (got.gap > 0.03) throw new Error(`${(got.gap * 1000).toFixed(0)} ms of the sound are missing`);
  const bytes = Buffer.from(got.data, 'base64');
  return { rate: got.rate, at: got.at, when: got.when, data: new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)) };
}

/** A part of it, in seconds. */
export const part = ({ rate, at, when, data }: Heard, from: number, to: number): Heard => ({ rate, at: at + from, when: when + from * 1000, data: data.subarray(Math.round(from * rate), Math.round(to * rate)) });

/** How loud it is, in decibels below the loudest there can be. Silence is less than −90. */
export const level = ({ data }: Heard): number => 10 * Math.log10(data.reduce((sum, v) => sum + v * v, 0) / Math.max(1, data.length) + 1e-12);

/** The strongest note in it, in hertz. */
export function note({ rate, data }: Heard, low = 80, high = 5000): number {
  const n = Math.min(data.length, 16_384);
  const start = Math.floor((data.length - n) / 2);
  // Soft at both ends, so that it does not matter where it was cut.
  const wave = Float64Array.from({ length: n }, (_, i) => data[start + i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))));
  /** How much of one note there is in it, by the way of Goertzel. */
  const strong = (hz: number) => {
    const c = 2 * Math.cos((2 * Math.PI * hz) / rate);
    let [a, b] = [0, 0];
    for (let i = 0; i < n; i++) [a, b] = [wave[i]! + c * a - b, a];
    return a * a + b * b - c * a * b;
  };
  let best = low;
  let most = -1;
  // First roughly, and then closer and closer.
  const look = (from: number, to: number, step: number) => {
    for (let hz = from; hz <= to; hz += step) {
      const it = strong(hz);
      if (it > most) [most, best] = [it, hz];
    }
  };
  let step = rate / n;
  look(low, high, step);
  while (step > best * 1e-4) {
    const [from, to] = [best - step, best + step];
    step /= 4;
    look(from, to, step);
  }
  return best;
}

export interface Beep {
  /** Seconds since the beginning of what was heard. */
  at: number;
  hz: number;
  loud: number;
}
/** Every short sound that begins after a bit of quiet, or that is a lot louder than what is there already. */
export function beeps(heard: Heard, quiet = 0.004): Beep[] {
  const { rate, data } = heard;
  const each = Math.round(rate / 500);
  const peaks = Array.from({ length: Math.floor(data.length / each) }, (_, k) => {
    let most = 0;
    for (let i = k * each; i < (k + 1) * each; i++) most = Math.max(most, Math.abs(data[i]!));
    return most;
  });
  const all: Beep[] = [];
  let last = -Infinity;
  for (let k = 0; k < peaks.length; k++) {
    if (k - last < 150 && peaks[k]! < all.at(-1)!.loud * 3) continue;
    const before = Math.max(quiet / 3, ...peaks.slice(Math.max(0, k - 20), Math.max(0, k - 1)));
    if (peaks[k]! < quiet || peaks[k]! < before * 3) continue;
    last = k;
    const at = (k * each) / rate;
    const it = part(heard, at, at + 0.05);
    all.push({ at, hz: note(it, 200, 4000), loud: Math.max(...peaks.slice(k, k + 25)) });
  }
  return all;
}
