import { tick } from '../casa/dom';
import { keep } from '../casa/keep';
import { loudspeakers } from '../casa/loud';

/** What the games sound like: wood, ivory, paper and small bells, made on the spot. Nothing is downloaded, and nobody hears anything before they have touched something. */

const kept = keep('sound', { on: true }, 'games');

/** What rings: which notes, how loud, and for how long. And what only hisses: around which note, how narrow, how loud and for how long. */
interface Voice {
  rings?: readonly (readonly [hertz: number, loud: number, long: number])[];
  hiss?: readonly [hertz: number, narrow: number, loud: number, long: number];
  wave?: OscillatorType;
}
/** A bell is not in tune with itself, and that is what makes it a bell. */
const bell = (hertz: number, long: number): Voice => ({ rings: [[hertz, 0.34, long], [hertz * 2.76, 0.12, long * 0.5], [hertz * 5.4, 0.05, long * 0.24]], hiss: [hertz * 3, 2, 0.1, 0.01] });
const VOICES = {
  ivory: { rings: [[2480, 0.24, 0.022]], hiss: [3600, 1.2, 0.8, 0.012] },
  cushion: { rings: [[118, 0.5, 0.09]], hiss: [340, 0.8, 0.5, 0.05] },
  pocket: { rings: [[84, 0.6, 0.16]], hiss: [420, 0.7, 0.9, 0.12] },
  cue: { rings: [[1150, 0.18, 0.016]], hiss: [2100, 1, 0.7, 0.014] },
  wood: { rings: [[390, 0.34, 0.034], [980, 0.1, 0.016]], hiss: [900, 1, 0.8, 0.018] },
  card: { hiss: [2900, 0.6, 0.34, 0.05] },
  chip: { rings: [[3150, 0.1, 0.02], [4720, 0.07, 0.014]], hiss: [4200, 1.4, 0.5, 0.012] },
  ten: bell(1244, 0.5),
  hundred: bell(1568, 0.6),
  thousand: bell(2093, 0.9),
  knock: { rings: [[165, 0.8, 0.09]], hiss: [620, 0.8, 1.6, 0.05] },
  buzz: { rings: [[108, 0.12, 0.55], [111, 0.12, 0.55]], wave: 'sawtooth' },
  flip: { rings: [[128, 0.36, 0.045]], hiss: [1300, 0.8, 0.5, 0.024] },
  steel: { rings: [[3300, 0.03, 0.03]], hiss: [2400, 1.4, 0.3, 0.02] },
} as const satisfies Record<string, Voice>;
export type Sound = keyof typeof VOICES;

let air: AudioContext | undefined;
let out: AudioNode;
let noise: AudioBuffer;
/** When each of them was last heard. Two at the same time only make it louder. */
const last = new Map<Sound, number>();

/** Browsers only make noise once somebody has touched something, so this has to be called right then. */
export function open(): void {
  if (!kept.on) return;
  if (!air) {
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    // So that a phone goes on playing music.
    if (session) session.type = 'ambient';
    try {
      air = new AudioContext({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    out = new GainNode(air, { gain: 0.7 });
    out.connect(new DynamicsCompressorNode(air, { threshold: -14, ratio: 6, attack: 0.002, release: 0.14 })).connect(air.destination);
    noise = new AudioBuffer({ length: Math.round(air.sampleRate * 0.3), sampleRate: air.sampleRate });
    const wave = noise.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
  }
  if (air.state !== 'running') void air.resume().catch(() => undefined);
}

/** Plays one of them, as loud as `loud` from 0 to 1, so many seconds from now. */
export function sound(which: Sound, loud = 1, after = 0): void {
  if (!kept.on || air?.state !== 'running' || loud < 0.02) return;
  const at = air.currentTime + 0.004 + after;
  if (at - (last.get(which) ?? -1) < 0.018) return;
  last.set(which, at);
  const { rings = [], hiss, wave = 'sine' }: Voice = VOICES[which];
  const fades = (much: number, long: number) => {
    const fade = new GainNode(air!, { gain: 0 });
    fade.gain.setValueAtTime(much * loud, at);
    fade.gain.exponentialRampToValueAtTime(1e-4, at + long * 3);
    fade.connect(out);
    return fade;
  };
  for (const [hertz, much, long] of rings) {
    const it = new OscillatorNode(air, { frequency: hertz, type: wave });
    it.connect(fades(much, long));
    it.start(at);
    it.stop(at + long * 3.2);
  }
  if (!hiss) return;
  const [hertz, narrow, much, long] = hiss;
  const it = new AudioBufferSourceNode(air, { buffer: noise });
  it.connect(new BiquadFilterNode(air, { type: 'bandpass', frequency: hertz, Q: narrow })).connect(fades(much, long));
  it.start(at, Math.random() * 0.1);
  it.stop(at + long * 3.2);
}

/** Somebody sits down to play, so there may be something to hear soon. */
export function listen(): void {
  if (kept.on) loudspeakers();
}

/** The switch on every sheet. They all mean the same. */
export function switched(): { el: HTMLElement; here(): void } {
  const { el, box } = tick('Sound', kept.on, (on) => {
    kept.on = on;
    if (on) open();
    else void air?.suspend().catch(() => undefined);
  });
  return { el, here: () => (box.checked = kept.on) };
}
