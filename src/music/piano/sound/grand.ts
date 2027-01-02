import { talk } from '../../../casa/talk';
import { Crew } from '../../../lib/crew';
import { hertz, MIDDLE } from '../notes.ts';
import { damped, SAMPLES, UNDAMPED } from './strings.ts';
import type { Jobs } from './strings.worker.ts';

/**
 * What one hears of the piano. The strings are built on the side as soon as somebody sits down, so that a key only has
 * to start one: that takes a few thousandths of a second. There is one piano, whoever plays it.
 */
const RATE = 44_100;
/** More strings than that at once nobody can tell apart, and the oldest ones are nearly silent. */
const MOST = 48;

interface Voice {
  key: number;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** The key is up, and only the pedal keeps it going. */
  hangs?: boolean;
}

const crew = new Crew<Jobs>(() => new Worker(new URL('./strings.worker.ts', import.meta.url), { type: 'module' }), 5000);
const strings = new Map<number, AudioBuffer>();
let echo: AudioBuffer | null = null;
let building: Promise<void> | null = null;

const bufferOf = (sides: Float32Array<ArrayBuffer>[]): AudioBuffer => {
  const it = new AudioBuffer({ length: sides[0]!.length, sampleRate: RATE, numberOfChannels: sides.length });
  sides.forEach((side, i) => it.copyToChannel(side, i));
  return it;
};

let context: AudioContext | null = null;
let bus: GainNode;
let out: GainNode;
let wood: AudioBuffer;
/** What somebody presses, and what the house plays by itself. */
const held = new Map<number, Voice>();
const all = new Set<Voice>();
let foot = false;
let loud = 0.8;
let silence = 0;

/** A piece of wood that gets hit. */
function block(): AudioBuffer {
  const x = new Float32Array(RATE * 0.06);
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    x[i] = Math.min(1, t * 4000) * (Math.sin(2 * Math.PI * 1150 * t) * Math.exp(-t * 130) + 0.5 * Math.sin(2 * Math.PI * 2870 * t) * Math.exp(-t * 210));
  }
  return bufferOf([x]);
}

function start(): AudioContext {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  // Whoever presses a key wants to hear it, even on an iPhone that is set to silent. Unless the microphone is on, see `ear.ts`.
  if (session && session.type !== 'play-and-record') session.type = 'playback';
  const it = new AudioContext({ latencyHint: 'interactive' });
  bus = it.createGain();
  out = it.createGain();
  // Ten fingers are a lot louder than one. This keeps them from cracking.
  const limit = new DynamicsCompressorNode(it, { threshold: -14, knee: 12, ratio: 5, attack: 0.004, release: 0.2 });
  bus.connect(limit).connect(out).connect(it.destination);
  const wet = new GainNode(it, { gain: 0.22 });
  const walls = it.createConvolver();
  void built().then(() => {
    walls.buffer = echo && it.sampleRate !== RATE ? null : echo;
    // A room only works at the speed of the loudspeakers. Most of them take the other one, and get a room of their own.
    if (!walls.buffer) void crew.do('room', [it.sampleRate]).then(([l, r]) => {
      const own = new AudioBuffer({ length: l.length, sampleRate: it.sampleRate, numberOfChannels: 2 });
      own.copyToChannel(l, 0);
      own.copyToChannel(r, 1);
      walls.buffer = own;
    }, () => undefined);
  });
  bus.connect(walls).connect(wet).connect(limit);
  wood = block();
  out.gain.value = loud;
  return it;
}

/** Builds all strings, those in the middle first. Somebody will press one of them before the others are done. */
function built(): Promise<void> {
  return (building ??= (async () => {
    const order = [...SAMPLES].sort((a, b) => Math.abs(a - MIDDLE - 2) - Math.abs(b - MIDDLE - 2));
    try {
      await Promise.all([...order.map(async (key) => strings.set(key, bufferOf([await crew.do('struck', [key, RATE])]))), crew.do('room', [RATE]).then((it) => (echo = bufferOf(it)))]);
    } catch (e) {
      // Whoever was offline gets another try the next time.
      building = null;
      throw e;
    }
  })());
}
/** The string that is closest, of those that are there already. */
function nearest(key: number): number | undefined {
  let best: number | undefined;
  for (const it of strings.keys()) if (best === undefined || Math.abs(it - key) < Math.abs(best - key)) best = it;
  return best;
}

function voice(key: number, strength: number, at: number): Voice | null {
  const near = nearest(key);
  if (!context || near === undefined) return null;
  const source = new AudioBufferSourceNode(context, { buffer: strings.get(near)!, playbackRate: 2 ** ((key - near) / 12) });
  // A hammer that comes slowly is not only softer, it is also duller.
  const felt = new BiquadFilterNode(context, { type: 'lowpass', Q: 0.3, frequency: Math.min(19_000, 350 + hertz(key) * (1.5 + 16 * strength ** 2) + 5500 * strength ** 2) });
  const gain = new GainNode(context, { gain: 0.07 + 0.55 * strength ** 1.7 });
  const side = new StereoPannerNode(context, { pan: ((key - 64) / 44) * 0.45 });
  source.connect(felt).connect(gain).connect(side).connect(bus);
  source.start(at);
  const it: Voice = { key, source, gain };
  all.add(it);
  source.onended = () => {
    all.delete(it);
    if (held.get(key) === it) held.delete(key);
    side.disconnect();
  };
  if (all.size > MOST) damp([...all][0]!, context.currentTime, 0.02);
  return it;
}
function damp({ key, gain, source }: Voice, at: number, slow = damped(key)): void {
  gain.gain.setTargetAtTime(0, at, slow);
  source.stop(at + slow * 8);
}
/** The record next door gets softer for as long as somebody plays. */
function playing(): void {
  talk.says(grand, true);
  clearTimeout(silence);
  silence = window.setTimeout(() => talk.says(grand, false), 4000);
}

export const grand = {
  /** Builds the strings, so that they are there when somebody wants them. */
  warm(): Promise<void> {
    return built();
  },
  /** How many of the strings are there, from 0 to 1. */
  get ready(): number {
    return strings.size / SAMPLES.length;
  },
  /** Turns it on. Browsers only allow that while somebody presses something. */
  open(): void {
    context ??= start();
    if (context.state !== 'running') void context.resume().catch(() => undefined);
    void built().catch(() => undefined);
  },
  /** Gives the loudspeakers back. */
  rest(): void {
    grand.hush();
    void context?.suspend().catch(() => undefined);
  },
  get loud(): number {
    return loud;
  },
  set loud(v) {
    loud = v;
    if (context) out.gain.setTargetAtTime(v, context.currentTime, 0.02);
  },
  /** The clock that everything here runs on, in seconds. */
  get now(): number {
    return context?.currentTime ?? 0;
  },
  /**
   * What somebody heard when the clock of the keys showed `time`, on the clock in here. To be asked when a key is down, and
   * not before: loudspeakers can take two seconds to begin, and this clock stands still until then.
   */
  heard(time: number): number {
    return grand.now - (context?.outputLatency || context?.baseLatency || 0) + (time - performance.now()) / 1000;
  },

  /** Somebody presses a key. */
  press(key: number, strength = 0.65): void {
    grand.open();
    const old = held.get(key);
    if (old) damp(old, context!.currentTime, 0.02);
    const it = voice(key, strength, context!.currentTime);
    if (it) held.set(key, it);
    playing();
  },
  /** And lets go of it. */
  release(key: number): void {
    const it = held.get(key);
    if (!it || !context || key >= UNDAMPED) return;
    if (foot) it.hangs = true;
    else {
      held.delete(key);
      damp(it, context.currentTime);
    }
  },
  get foot(): boolean {
    return foot;
  },
  set foot(down) {
    foot = down;
    if (!down) for (const [key, it] of held) if (it.hangs) (held.delete(key), damp(it, context!.currentTime));
  },
  /** The house plays a note by itself, at a moment that may still be a little ahead. */
  sound(key: number, strength: number, at: number, long: number): void {
    const it = voice(key, strength, Math.max(at, grand.now));
    if (it && key < UNDAMPED) damp(it, Math.max(at, grand.now) + long);
    playing();
  },
  /** One click of the metronome. */
  click(first: boolean, at: number): void {
    if (!context) return;
    const source = new AudioBufferSourceNode(context, { buffer: wood, playbackRate: first ? 1.35 : 1 });
    source.connect(new GainNode(context, { gain: first ? 0.5 : 0.32 })).connect(bus);
    source.start(Math.max(at, context.currentTime));
    const it: Voice = { key: -1, source, gain: new GainNode(context) };
    all.add(it);
    source.onended = () => all.delete(it);
  },
  /** Everything is quiet, and what was still to come does not. */
  hush(): void {
    if (!context) return;
    for (const it of all) {
      if (it.key < 0) it.source.stop();
      else {
        it.gain.gain.cancelScheduledValues(context.currentTime);
        damp(it, context.currentTime, 0.04);
      }
    }
    held.clear();
    clearTimeout(silence);
    talk.says(grand, false);
  },
};
