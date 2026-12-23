import { keys, Player } from './hands.ts';
import { bass, chime, clap, clock, duck, echo, electric, hat, keysShaken, kick, knock, saws, struck, sweep } from './machines.ts';
import { piano } from './piano.ts';
import { add, both, curve, loud, loudness, master, noise, pitch, place, RATE, smooth, through, warm, within, type Ear, type Stereo } from './sound.ts';

/**
 * House music that is made of a house. The clock keeps the time, the keys are the shaker, somebody knocks, and the
 * tune is the doorbell. The other side is the same evening, one floor up.
 */

const TEMPO = 124;
const BEAT = 60 / TEMPO;
const STEP = BEAT / 4;
const BAR = BEAT * 4;
/** Every other step comes a little late. That is what makes people move. */
const LATE = 0.13;
const when = (bar: number, step = 0): number => bar * BAR + (step + (step % 2 ? LATE : 0)) * STEP;

/** Four chords for eight bars: what the hands play, what is below them, and how far up the bass goes before it comes home. */
const CHORDS = {
  Am: { root: 33, seventh: 10, notes: keys('G3 B3 C4 E4') },
  F: { root: 29, seventh: 11, notes: keys('G3 A3 C4 E4') },
  Dm: { root: 38, seventh: 10, notes: keys('F3 A3 C4 E4') },
  Em: { root: 28, seventh: 10, notes: keys('G3 B3 D4 F#4') },
};
const LOOP = ['Am', 'Am', 'F', 'Em', 'Am', 'Am', 'Dm', 'Em'] as const;
const chord = (bar: number) => CHORDS[LOOP[bar % 8]!];

type Part = 'clock' | 'knock' | 'kick' | 'keys' | 'hats' | 'clap' | 'open' | 'bass' | 'stab' | 'bell' | 'pad' | 'wire';
/** Who plays, for every eight bars. */
const EVENING = [
  'clock knock',
  'clock kick keys knock',
  'clock kick keys hats clap',
  'kick keys hats clap knock bass',
  'kick keys hats clap knock bass stab',
  'kick keys hats clap open bass stab',
  'kick keys hats clap open bass stab bell',
  'kick keys hats clap open knock bass stab wire',
  'clock pad stab bell',
  'clock keys pad stab',
  'kick keys hats clap open knock bass stab bell',
  'kick keys hats clap open knock bass stab wire',
  'kick keys hats clap open bass stab bell pad',
  'kick keys hats clap open knock bass stab wire bell',
  'kick keys hats clap knock bass stab bell',
  'clock kick keys hats knock',
].map((line) => line.split(' ') as Part[]);
const BARS = EVENING.length * 8;
const plays = (part: Part, bar: number): boolean => EVENING[Math.floor(bar / 8)]?.includes(part) ?? false;

/** Is there a kick on this beat? It leaves out the last two before something new begins, and all of them at the very end. */
const kicks = (bar: number, beat: number): boolean => {
  if (!plays('kick', bar) && !(bar >= 4 && bar < 8)) return false;
  if (bar >= BARS - 4) return false;
  return !((bar % 32 === 31 || bar === 55) && beat > 1);
};

const over = (bus: Stereo, what: Stereo, gain: number, at: number): void => what.forEach((ear, k) => add(bus[k]!, ear, gain, at));
/** Puts something in one spot between the ears, from 0 on the left to 1 on the right. */
const spot = (bus: Stereo, what: Ear, gain: number, at: number, side = 0.5): void => {
  add(bus[0], what, gain * Math.cos((side * Math.PI) / 2) * Math.SQRT2, at);
  add(bus[1], what, gain * Math.sin((side * Math.PI) / 2) * Math.SQRT2, at);
};

/** Where everything comes together. Every part says how loud it wants to be, and how much of the room it needs. */
class Desk {
  readonly all: Stereo;
  private room: Stereo;
  private seconds: number;

  constructor(seconds: number) {
    this.seconds = seconds;
    this.all = both(seconds);
    this.room = both(seconds);
  }

  /** An empty strip of tape. */
  get tape(): Stereo {
    return both(this.seconds);
  }

  /** `lufs` is how loud it is while it plays. The pauses do not count. */
  add(tape: Stereo, lufs: number, room = 0): void {
    const gain = loud(lufs - loudness(tape));
    over(this.all, tape, gain, 0);
    if (room) over(this.room, tape, gain * room, 0);
  }

  done(): Stereo {
    const hall = place({ lasts: [[100, 0.9], [600, 1.5], [3000, 1.2], [9000, 0.5]], gains: [[90, -20], [250, -5], [700, 0], [5000, -4], [12000, -12]], first: 0.018, builds: 0.05, wide: 1, seed: 71 });
    this.room.forEach((ear, k) => add(this.all[k]!, within(ear, hall[k]!)));
    return this.all;
  }
}

/** The whole evening. */
function evening(tail: number): Stereo {
  const seconds = BARS * BAR + tail;
  const beats: number[] = [];
  for (let bar = 0; bar < BARS; bar++) for (let beat = 0; beat < 4; beat++) if (kicks(bar, beat)) beats.push(when(bar, beat * 4));
  const desk = new Desk(seconds);
  /** Says a number between 0 and 1 for every step, always the same one, so that nothing is ever quite as loud as the time before. */
  const wave = (bar: number, step: number) => 0.85 + (((bar * 7 + step * 5) % 9) / 9) * 0.3;

  {
    const tape = desk.tape;
    const boom = kick();
    for (const at of beats) spot(tape, boom, 1, at);
    desk.add(tape, -17.5);
  }
  {
    const tape = desk.tape;
    const hands = [clap(11), clap(12), clap(13)];
    for (let bar = 0; bar < BARS; bar++) {
      for (let step = 0; step < 16; step++) {
        const at = when(bar, step);
        if (plays('clap', bar) && (step === 4 || step === 12)) over(tape, hands[bar % 3]!, 1, at);
        // A hand that cannot keep still at the end of every eight bars.
        if (plays('clap', bar) && bar % 8 === 7 && (step === 15 || step === 9)) over(tape, hands[(bar + 1) % 3]!, 0.36, at);
        if (bar >= 78 && bar < 80 && (bar === 79 || step % 2 === 0)) over(tape, hands[step % 3]!, 0.16 + ((bar - 78) * 16 + step) * 0.018, at);
      }
    }
    desk.add(tape, -21.5, 0.16);
  }
  {
    // What keeps going all the time: metal, keys, and the clock.
    const [metal, bunch, time] = [desk.tape, desk.tape, desk.tape];
    const [shut, open, tick, tock] = [hat(false), hat(true), clock(false), clock(true)];
    const jingle = [1, 2, 3, 4].map(keysShaken);
    for (let bar = 0; bar < BARS; bar++) {
      for (let step = 0; step < 16; step++) {
        const at = when(bar, step);
        if (plays('hats', bar)) spot(metal, shut, [0.5, 0.26, 0.8, 0.34][step % 4]! * wave(bar, step), at, 0.4);
        if (plays('open', bar) && step % 4 === 2) spot(metal, open, 0.8, at, 0.42);
        if (plays('keys', bar) || (bar >= 6 && bar < 8)) {
          // They get faster and louder right before it all comes back.
          const build = bar >= 72 && bar < 80 ? 0.15 + ((bar - 72) / 8) * 0.75 : 0;
          over(bunch, jingle[(bar + step) % 4]!, Math.max([0.3, 0.14, 1, 0.24][step % 4]! * (bar < 8 ? 0.6 : 1), build) * wave(bar, step), at);
        }
        if (plays('clock', bar) && step % 4 === 0) spot(time, step % 8 ? tock : tick, bar < 8 || bar > 63 ? 1 : 0.6, at, 0.64);
      }
    }
    desk.add(metal, -28);
    desk.add(bunch, -26.5, 0.12);
    desk.add(time, -26, 0.25);
  }
  {
    // Somebody is at the door, and does not stop knocking until somebody opens. At the end, somebody leaves.
    const tape = desk.tape;
    const wood = [knock(178), knock(232), knock(151)] as const;
    for (let bar = 8; bar < BARS; bar++) {
      if (!plays('knock', bar)) continue;
      for (const [step, which] of [[3, 1], [6, 0], [11, 1], [14, 2]] as const) if (step !== 11 || bar % 2 === 0) spot(tape, wood[which], 0.5 * wave(bar, step), when(bar, step), which ? 0.28 : 0.36);
    }
    for (const [bar, much] of [[0, 1.5], [4, 1.1]] as const) [0, 3, 6].forEach((step, i) => spot(tape, wood[i === 2 ? 0 : 1], much, when(bar, step), 0.34));
    const shutting = struck(0.7, [[74, 0.9, 0.09], [121, 0.6, 0.06], [203, 0.35, 0.04], [410, 0.2, 0.02]], 0.002);
    const latch = struck(0.08, [[1650, 0.4, 0.007], [2870, 0.35, 0.005], [4300, 0.2, 0.004]], 0.0002);
    const out = when(BARS - 1);
    spot(tape, shutting, 1.8, out, 0.34);
    spot(tape, latch, 1, out + 0.012, 0.34);
    spot(tape, latch, 0.8, out + 0.15, 0.34);
    desk.add(tape, -24, 0.3);
  }
  {
    // What is below.
    const tape = desk.tape;
    const lines = [
      [[2, 0, 0.7, 0.9], [3, 0, 2.4, 1], [6, 12, 0.8, 0.8], [10, 0, 1.6, 1], [13, 7, 0.7, 0.8], [14, 10, 1.6, 0.9]],
      [[2, 0, 0.7, 0.9], [3, 0, 2.4, 1], [7, 12, 0.8, 0.8], [10, 0, 0.8, 1], [11, 0, 1.6, 0.9], [14, 7, 1.7, 0.9]],
    ] as const;
    const plucked = new Map<string, Ear>();
    for (let bar = 0; bar < BARS; bar++) {
      if (!plays('bass', bar) || (bar >= 104 && bar < 108)) continue;
      const { root, seventh } = chord(bar);
      for (const [step, up, long, speed] of lines[bar % 2]!) {
        const key = root + (up === 10 ? seventh : up);
        const name = `${key} ${long} ${speed}`;
        if (!plucked.has(name)) plucked.set(name, bass(key, long * STEP, speed));
        spot(tape, plucked.get(name)!, 1, when(bar, step));
      }
    }
    for (const ear of tape) through(ear, ['low', 1400, 0.7], ['high', 32]);
    desk.add(duck(tape, beats, 0.62, 0.1), -20);
  }
  {
    // The chords, short ones. How bright they are changes all evening.
    const tape = desk.tape;
    const rhythm = [[3, 6, 10], [3, 6, 9, 14]];
    const short = new Map<string, Stereo>();
    for (let bar = 0; bar < BARS; bar++) {
      if (!plays('stab', bar)) continue;
      const name = LOOP[bar % 8]!;
      if (!short.has(name)) short.set(name, saws(chord(bar).notes.flatMap((k, i) => (i ? [k, k + 12] : [k])), 0.2, { fades: 0.16, many: 3, seed: 40 + short.size, apart: 0.1 }));
      for (const step of (plays('kick', bar) ? rhythm : [[3], [6]])[bar % 2]!) over(tape, short.get(name)!, step === 6 ? 1 : 0.8, when(bar, step));
    }
    const opens = curve([[32, 420], [40, 1000], [48, 2100], [56, 2500], [63, 3200], [64, 1500], [72, 500], [79.9, 3000], [80, 2500], [96, 2200], [104, 3600], [112, 2000], [120, 420]], true);
    sweep(tape, (t) => opens(t / BAR) * (1 + 0.12 * Math.sin(t * 0.7)), 1.5);
    for (const ear of tape) through(ear, ['high', 170, 0.7]);
    const again = duck(echo(tape, STEP * 3, { again: 0.5 }), beats, 0.55, 0.16);
    desk.add(duck(tape, beats, 0.3), -20, 0.22);
    desk.add(again, -27, 0.4);
  }
  {
    // The doorbell.
    const tape = desk.tape;
    const chimes = new Map([64, 67, 69, 71, 72, 74, 76].map((key) => [key, chime(pitch(key))]));
    const tunes = [[[0, 76], [6, 72]], [], [[0, 76], [6, 72], [12, 69]], [[4, 71], [10, 67]], [[0, 76], [6, 72]], [], [[0, 74], [6, 72], [12, 69]], [[4, 71]]] as const;
    for (let bar = 0; bar < BARS; bar++) {
      // The first two times it is only the bell.
      const tune = plays('bell', bar) ? tunes[bar % 8]! : bar === 2 || bar === 6 || bar === BARS - 4 ? tunes[0] : [];
      for (const [step, key] of tune) spot(tape, chimes.get(key)!, 1, when(bar, step), 0.62);
    }
    const again = duck(echo(tape, STEP * 3, { again: 0.55, high: 3400, low: 420 }), beats, 0.4);
    desk.add(tape, -23, 0.35);
    desk.add(again, -29, 0.4);
  }
  {
    // An electric piano that has something to say now and then.
    const tape = desk.tape;
    const says = [[[0, 76, 2], [3, 79, 1], [4, 76, 3], [10, 74, 2], [14, 72, 2]], [[0, 71, 6], [8, 72, 1], [10, 71, 2], [14, 67, 2]], [[0, 69, 5], [7, 72, 2], [10, 76, 4]], [[0, 74, 6], [8, 71, 6]]] as const;
    for (let bar = 0; bar < BARS; bar++) if (plays('wire', bar)) for (const [step, key, long] of says[bar % 4]!) spot(tape, electric(key, long * STEP, 0.5), 1, when(bar, step), 0.38);
    const again = echo(tape, STEP * 3, { again: 0.42, high: 3000 });
    desk.add(tape, -22.5, 0.2);
    desk.add(again, -30, 0.3);
  }
  {
    // And something soft behind all of it.
    const tape = desk.tape;
    const soft = new Map<string, Stereo>();
    for (let bar = 0; bar < BARS; bar++) {
      if (!plays('pad', bar)) continue;
      const { root, notes } = chord(bar);
      const name = LOOP[bar % 8]!;
      if (!soft.has(name)) soft.set(name, saws([root + 12, root + 24, ...notes, notes[2]! + 12], BAR * 0.98, { many: 5, apart: 0.13, rises: 0.35, lets: 0.4, seed: 60 + soft.size }));
      over(tape, soft.get(name)!, plays('kick', bar) ? 0.4 : 1, when(bar));
    }
    const clears = curve([[64, 560], [72, 900], [79.9, 3800], [80, 900], [96, 1000], [104, 1600]], true);
    sweep(tape, (t) => clears(t / BAR) * (1 + 0.15 * Math.sin(t * 0.9)), 0.8);
    for (const ear of tape) through(ear, ['high', 85, 0.7]);
    desk.add(duck(tape, beats, 0.6, 0.16), -20.5, 0.2);
    // Air that gets pulled in before it all comes back.
    const air = [noise(8 * BAR, 81), noise(8 * BAR, 82)] as Stereo;
    sweep(air, (t) => 300 * 22 ** (t / (8 * BAR)), 1.1);
    for (const ear of air) for (let i = 0; i < ear.length; i++) ear[i]! *= (i / ear.length) ** 2.4;
    const pulled = desk.tape;
    over(pulled, air, 1, when(72));
    desk.add(pulled, -27, 0.2);
  }
  return desk.done();
}

/** Lets the end fade out. */
function fade(it: Stereo, seconds: number): void {
  const n = Math.round(seconds * RATE);
  for (const ear of it) for (let i = 0; i < n; i++) ear[ear.length - 1 - i]! *= smooth(i / n);
}

function frontDoor(): Stereo {
  const all = evening(2.5);
  for (const ear of all) through(ear, ['high', 24], ['bell', 280, 0.8, -1.5], ['high shelf', 9000, 0.7, 1]);
  warm(all, 1.15);
  fade(all, 2.2);
  return master(all, { lufs: -13, most: -1.4 });
}

/* One floor up ------------------------------------------------------------------------------------- */

/** What somebody plays along with it: which bar of the eight, on which half of a beat, which key, and for how long. */
type Line = readonly (readonly [bar: number, eighth: number, key: string, long: number, much: number])[];
const THEME: Line = [
  [0, 0, 'E5', 3, 0.62], [0, 3, 'C5', 3, 0.54], [0, 6, 'B4', 1, 0.44], [0, 7, 'A4', 1, 0.44],
  [1, 0, 'B4', 5, 0.52], [1, 6, 'E4', 1, 0.36], [1, 7, 'G4', 1, 0.42],
  [2, 0, 'A4', 3, 0.5], [2, 3, 'C5', 3, 0.54], [2, 6, 'E5', 2, 0.6],
  [3, 0, 'D5', 4, 0.58], [3, 4, 'B4', 2, 0.48], [3, 6, 'G4', 2, 0.42],
  [4, 0, 'E5', 3, 0.62], [4, 3, 'C5', 3, 0.54], [4, 6, 'B4', 1, 0.46], [4, 7, 'C5', 1, 0.5],
  [5, 0, 'G5', 4, 0.68], [5, 4, 'E5', 4, 0.58],
  [6, 0, 'F5', 3, 0.64], [6, 3, 'E5', 3, 0.58], [6, 6, 'C5', 2, 0.5],
  [7, 0, 'D5', 2, 0.54], [7, 2, 'B4', 6, 0.5],
];
const SECOND: Line = [
  [0, 1, 'A4', 1, 0.42], [0, 2, 'C5', 1, 0.48], [0, 3, 'E5', 1, 0.54], [0, 4, 'B5', 4, 0.62],
  [1, 2, 'A5', 1, 0.54], [1, 3, 'G5', 2, 0.54], [1, 5, 'E5', 3, 0.48],
  [2, 1, 'A4', 1, 0.42], [2, 2, 'C5', 1, 0.48], [2, 3, 'E5', 1, 0.54], [2, 4, 'A5', 4, 0.62],
  [3, 2, 'G5', 1, 0.52], [3, 3, 'F#5', 2, 0.52], [3, 5, 'D5', 3, 0.46],
  [4, 1, 'C5', 1, 0.46], [4, 2, 'E5', 1, 0.52], [4, 3, 'G5', 1, 0.58], [4, 4, 'C6', 4, 0.64],
  [5, 2, 'B5', 1, 0.56], [5, 3, 'G5', 2, 0.54], [5, 5, 'E5', 3, 0.48],
  [6, 0, 'F5', 3, 0.58], [6, 3, 'E5', 3, 0.52], [6, 6, 'D5', 2, 0.48],
  [7, 0, 'E5', 2, 0.52], [7, 2, 'B4', 6, 0.44],
];
const LEFT = { Am: 'A2 E3', F: 'F2 C3', Dm: 'D2 A2', Em: 'E2 B2' };

function upstairs(): Stereo {
  const party = evening(6);
  const seconds = party[0].length / RATE;
  // Boards, a carpet, and whatever is under them. Hardly anything gets through but the low end.
  const floor = place({ lasts: [[50, 0.4], [120, 0.32], [400, 0.16], [2000, 0.08]], gains: [[40, 0], [110, 1], [200, -4], [400, -16], [900, -32], [2500, -50]], first: 0.001, builds: 0.01, wide: 0.5, seed: 91 });
  const below = party.map((ear, k) => within(ear, floor[k]!)) as Stereo;
  // Halfway through, somebody downstairs opens the door for a while.
  const ajar = curve([[63.6, 0], [64.2, 1], [79, 1], [79.9, 0]]);
  const hall = place({ lasts: [[100, 0.7], [800, 0.9], [4000, 0.6]], gains: [[80, -6], [300, 0], [1500, -4], [4000, -13], [9000, -28]], first: 0.02, builds: 0.05, wide: 0.7, seed: 92 });
  const door = party.map((ear, k) => within(ear, hall[k]!)) as Stereo;
  for (const ear of door) for (let i = 0; i < ear.length; i++) ear[i]! *= smooth(ajar(i / RATE / BAR));

  const somebody = new Player(124);
  const bars = (from: number, line: Line, softer = 1, up = 0) => {
    for (const [bar, eighth, name, long, much] of line) somebody.press(when(from + bar, eighth * 2) + 0.012, keys(name)[0]! + up, (0.2 + much * 0.72) * softer, when(from + bar, (eighth + long) * 2) - 0.02, 0.009);
  };
  for (let bar = 16; bar < BARS - 4; bar++) {
    const name = LOOP[bar % 8]!;
    const { notes } = CHORDS[name];
    const at = when(bar);
    somebody.change(at, 0.14);
    const alone = bar < 24 || (bar >= 56 && bar < 64);
    const much = alone ? 0.42 : 0.34;
    keys(LEFT[name]).forEach((k, i) => somebody.press(at + i * 0.014, k, 0.42, at + BAR * 0.9));
    if (bar % 2 === 0 || alone) somebody.chord(when(bar, 3) + 0.01, notes, much, when(bar, 9), 0.012);
    if (bar % 2 || alone) somebody.chord(when(bar, 10) + 0.01, notes.slice(1), much * 0.88, when(bar, 15.5), 0.012);
  }
  bars(24, THEME, 0.95);
  bars(32, THEME);
  bars(40, SECOND);
  bars(48, THEME, 1.05);
  bars(72, SECOND, 0.95);
  bars(80, THEME, 1.08);
  bars(88, SECOND, 1.05);
  bars(96, THEME, 0.95);
  bars(104, SECOND, 0.85);
  bars(112, THEME.filter(([bar]) => bar < 4), 0.8);
  // The party is over, and so is this.
  const end = when(BARS - 4);
  somebody.change(end, 0.14);
  somebody.chord(end, keys('A2 E3 G3 B3 C4 E4'), 0.36, end + 11, 0.05);
  somebody.press(when(BARS - 3, 4), keys('E5')[0]!, 0.42, end + 11);
  somebody.press(when(BARS - 3, 10), keys('C5')[0]!, 0.36, end + 11);
  somebody.up(seconds - 0.8);
  const near = piano({ notes: somebody.notes, pedal: somebody.feet, seconds, seed: 14, room: { lasts: 1.6, wet: 0.36 } });

  // The clock up here is closer.
  const time = both(seconds);
  const [tick, tock] = [clock(false), clock(true)];
  for (let beat = 0; beat < BARS * 4 + 6; beat++) spot(time, beat % 2 ? tock : tick, 0.1, beat * BEAT, 0.74);

  const all = both(seconds);
  const bring = (it: Stereo, lufs: number) => over(all, it, loud(lufs - loudness(it)), 0);
  bring(below, -21);
  bring(door, -23);
  bring(near, -17.5);
  bring(time, -36);
  for (const ear of all) through(ear, ['high', 26], ['bell', 260, 0.8, -1.5]);
  warm(all, 1.05);
  fade(all, 3);
  return master(all, { lufs: -15.5, most: -1.4 });
}

export const sides = [
  [{ file: 'front-door.mp3', title: 'Front Door', press: frontDoor }],
  [{ file: 'upstairs.mp3', title: 'Upstairs', press: upstairs }],
];
