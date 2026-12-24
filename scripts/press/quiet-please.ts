import { clock, key, keys, Player, type Breath } from './hands.ts';
import { piano } from './piano.ts';
import { master, mix, through, type Stereo } from './sound.ts';

/**
 * Two pieces for a piano that does not want to wake anybody. Both have belonged to everybody for a long time:
 * Erik Satie published the first one in 1888, and Johann Sebastian Bach wrote the second one down in 1722.
 * The notes follow the editions of the Mutopia Project, whose typesetters gave them to the public domain:
 * mutopiaproject.org/ftp/SatieE/gymnopedie_1 and mutopiaproject.org/ftp/BachJS/BWV846/wtk1-prelude1
 */

/* Gymnopédie No. 1 -------------------------------------------------------------------------------- */

interface Bar {
  bass: string;
  /** What comes on the second beat, and once also on the third. */
  chord: string;
  third?: string;
}
const G = { bass: 'G2', chord: 'B3 D4 F#4' };
const D = { bass: 'D2', chord: 'A3 C#4 F#4' };
/** The bars both halves begin with: 31 of them. */
const BARS: Bar[] = [
  ...Array.from({ length: 16 }, (_, i) => (i % 2 ? D : G)),
  { bass: 'F#2', chord: 'A3 C#4 F#4' },
  { bass: 'B1', chord: 'B3 D4 F#4' },
  { bass: 'E2', chord: 'G3 B3' },
  { bass: 'E2', chord: 'B3 D4 G4' },
  { bass: 'D2', chord: 'F3 A3 D4' },
  { bass: 'A1', chord: 'A3 C4 E4' },
  { bass: 'D2', chord: 'G3 B3 E4' },
  { bass: 'D2', chord: 'D3 G3 B3 E4' },
  { bass: 'D2', chord: 'C3 E3 A3 D4' },
  { bass: 'D2', chord: 'C3 F#3 A3 D4' },
  { bass: 'D2', chord: 'A3 C4 F4' },
  { bass: 'D2', chord: 'A3 C4 E4' },
  { bass: 'D2', chord: 'D3 G3 B3 E4' },
  { bass: 'D2', chord: 'C3 E3 A3 D4' },
  { bass: 'D2', chord: 'C3 F#3 A3 D4' },
];
/** And how each of them ends: six more, and then two chords. */
const ENDS: Bar[][] = [
  [
    { bass: 'E2', chord: 'B3 E4 G4' },
    { bass: 'F#2', chord: 'A3 C#4 F#4' },
    { bass: 'B1', chord: 'B3 D4 F#4' },
    { bass: 'E2', chord: 'C#4 E4 A4' },
    { bass: 'E2', chord: 'A3 C#4 F#4 A4' },
    { bass: 'E2', chord: 'B2 A3 D4', third: 'E3 B3 D4 G4' },
  ],
  [
    { bass: 'E2', chord: 'B3 E4 G4' },
    { bass: 'E2', chord: 'A3 D4 F4 A4' },
    { bass: 'E2', chord: 'A3 C4 F4' },
    { bass: 'E2', chord: 'C4 E4 A4' },
    { bass: 'E2', chord: 'A3 C4 F4 A4' },
    { bass: 'E2', chord: 'B2 A3 D4', third: 'E3 B3 D4 G4' },
  ],
];
const LAST = [['A2 G3 C4 E4 A4 C5', 'D2 A2 D3 D4 F#4 A4 D5'], ['A2 G3 C4 E4 A4 C5', 'D2 A2 D3 D4 F4 A4 D5']] as const;

/** The tune: in which bar and on which beat, which key, for how many beats, and how much it wants to be heard. */
type Sung = readonly [bar: number, beat: number, name: string, beats: number, much: number];
const TUNE: readonly Sung[] = [
  [5, 2, 'F#5', 1, 0.5], [5, 3, 'A5', 1, 0.6], [6, 1, 'G5', 1, 0.62], [6, 2, 'F#5', 1, 0.6], [6, 3, 'C#5', 1, 0.58], [7, 1, 'B4', 1, 0.6], [7, 2, 'C#5', 1, 0.64], [7, 3, 'D5', 1, 0.66], [8, 1, 'A4', 3, 0.56],
  [9, 1, 'F#4', 12, 0.5],
  [13, 2, 'F#5', 1, 0.42], [13, 3, 'A5', 1, 0.52], [14, 1, 'G5', 1, 0.56], [14, 2, 'F#5', 1, 0.55], [14, 3, 'C#5', 1, 0.52], [15, 1, 'B4', 1, 0.55], [15, 2, 'C#5', 1, 0.6], [15, 3, 'D5', 1, 0.64], [16, 1, 'A4', 3, 0.54],
  [17, 1, 'C#5', 3, 0.52], [18, 1, 'F#5', 3, 0.56], [19, 1, 'E4', 9, 0.54],
  [22, 1, 'A4', 1, 0.44], [22, 2, 'B4', 1, 0.48], [22, 3, 'C5', 1, 0.53], [23, 1, 'E5', 1, 0.6], [23, 2, 'D5', 1, 0.58], [23, 3, 'B4', 1, 0.54], [24, 1, 'D5', 1, 0.58], [24, 2, 'C5', 1, 0.56], [24, 3, 'B4', 1, 0.52],
  [25, 1, 'D5', 5, 0.56], [26, 3, 'D5', 1, 0.5],
  [27, 1, 'E5', 1, 0.62], [27, 2, 'F5', 1, 0.68], [27, 3, 'G5', 1, 0.74], [28, 1, 'A5', 1, 0.8], [28, 2, 'C5', 1, 0.6], [28, 3, 'D5', 1, 0.62], [29, 1, 'E5', 1, 0.66], [29, 2, 'D5', 1, 0.6], [29, 3, 'B4', 1, 0.54],
  [30, 1, 'D5', 5, 0.55], [31, 3, 'D5', 1, 0.5],
];
const TUNES: readonly (readonly Sung[])[] = [
  [[32, 1, 'G5', 3, 0.66], [33, 1, 'F#5', 3, 0.7], [34, 1, 'B4', 1, 0.52], [34, 2, 'A4', 1, 0.48], [34, 3, 'B4', 1, 0.5], [35, 1, 'C#5', 1, 0.54], [35, 2, 'D5', 1, 0.56], [35, 3, 'E5', 1, 0.6], [36, 1, 'C#5', 1, 0.53], [36, 2, 'D5', 1, 0.52], [36, 3, 'E5', 1, 0.5], [37, 1, 'F#4', 3, 0.48]],
  [[32, 1, 'G5', 3, 0.64], [33, 1, 'F5', 3, 0.68], [34, 1, 'B4', 1, 0.52], [34, 2, 'C5', 1, 0.54], [34, 3, 'F5', 1, 0.6], [35, 1, 'E5', 1, 0.58], [35, 2, 'D5', 1, 0.54], [35, 3, 'C5', 1, 0.5], [36, 1, 'E5', 1, 0.52], [36, 2, 'D5', 1, 0.48], [36, 3, 'C5', 1, 0.44], [37, 1, 'F4', 3, 0.42]],
];
const HALF = 39;

function gymnopedie(): Stereo {
  const breaths: Breath[] = [];
  for (const half of [0, 1]) {
    // Lent et douloureux.
    const lines = [[1, 5, 0.03], [5, 9, 0.05], [9, 13, 0.06], [13, 17, 0.05], [17, 22, 0.09], [22, 27, 0.07], [27, 32, 0.09], [32, 34, 0.02], [34, 38, half ? 0.18 : 0.12], [38, 40, half ? 0.4 : 0.2]] as const;
    for (const [a, b, slows] of lines) breaths.push({ from: (half * HALF + a - 1) * 3, to: (half * HALF + b - 1) * 3, slows });
  }
  const time = clock(HALF * 2 * 3, 69, breaths);
  const begin = 0.35;
  const when = (half: number, bar: number, beat = 1) => begin + time((half * HALF + bar - 1) * 3 + beat - 1);
  const somebody = new Player(1888);

  for (const half of [0, 1]) {
    const softer = half ? 0.94 : 1;
    [...BARS, ...ENDS[half]!].forEach(({ bass, chord, third }, i) => {
      const bar = i + 1;
      // On their own, the chords come forward a little. As soon as somebody sings, they step back.
      const alone = bar < 5 || (bar > 9 && bar < 13) || bar === 20 || bar === 21;
      const swell = bar >= 25 && bar <= 29 ? 0.05 : bar >= 32 && bar <= 33 ? 0.06 : bar >= 13 && bar <= 16 ? -0.03 : 0;
      const [now, next] = [when(half, bar), when(half, bar + 1)];
      somebody.change(now);
      somebody.press(now - 0.012, key(bass), (0.5 + swell + (alone ? 0.03 : 0)) * softer, now + (next - now) * 0.4);
      somebody.chord(when(half, bar, 2) + 0.008, keys(chord), (0.36 + swell + (alone ? 0.05 : 0)) * softer, when(half, bar, third ? 3 : 4) - 0.04);
      if (third) somebody.chord(when(half, bar, 3) + 0.012, keys(third), 0.33 * softer, next - 0.04, 0.012);
    });
    for (const [bar, beat, name, beats, much] of [...TUNE, ...TUNES[half]!]) {
      const at = when(half, bar, beat);
      const until = when(half, bar, beat + beats);
      const again = bar === 25 || bar === 30;
      somebody.press(at - 0.004, key(name), (0.24 + much * 0.82) * softer, again ? until - 0.09 : until + 0.05);
    }
    LAST[half]!.forEach((names, i) => {
      const now = when(half, 38 + i);
      somebody.change(now);
      const until = half && i ? now + 9 : when(half, 39 + i) - 0.05;
      somebody.chord(now, keys(names), (i ? 0.38 : 0.42) * softer, until, i ? 0.045 : 0.016);
    });
  }
  const seconds = when(1, 39) + 9.5;
  somebody.up(seconds - 1.6);
  return finish(piano({ notes: somebody.notes, pedal: somebody.feet, seconds, seed: 3, room: { lasts: 1.5, wet: 0.3 } }), seconds);
}

/* Prelude in C, from the Well-Tempered Clavier ----------------------------------------------------- */

/** Every bar is one chord, taken apart. */
const CHORDS = `C4 E4 G4 C5 E5|C4 D4 A4 D5 F5|B3 D4 G4 D5 F5|C4 E4 G4 C5 E5|C4 E4 A4 E5 A5|C4 D4 F#4 A4 D5|B3 D4 G4 D5 G5|B3 C4 E4 G4 C5
A3 C4 E4 G4 C5|D3 A3 D4 F#4 C5|G3 B3 D4 G4 B4|G3 Bb3 E4 G4 C#5|F3 A3 D4 A4 D5|F3 Ab3 D4 F4 B4|E3 G3 C4 G4 C5|E3 F3 A3 C4 F4
D3 F3 A3 C4 F4|G2 D3 G3 B3 F4|C3 E3 G3 C4 E4|C3 G3 Bb3 C4 E4|F2 F3 A3 C4 E4|F#2 C3 A3 C4 Eb4|Ab2 F3 B3 C4 D4|G2 F3 G3 B3 D4
G2 E3 G3 C4 E4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|G2 Eb3 A3 C4 F#4|G2 E3 G3 C4 G4|G2 D3 G3 C4 F4|G2 D3 G3 B3 F4|C2 C3 G3 Bb3 E4`
  .split(/[|\n]/)
  .map(keys);
const ORDER = [0, 1, 2, 3, 4, 2, 3, 4];
/** How much each bar leans forward. The knots are where the chords rub against each other. */
const LEANS = [0.3, 0.38, 0.42, 0.32, 0.44, 0.46, 0.5, 0.42, 0.36, 0.42, 0.34, 0.5, 0.42, 0.52, 0.4, 0.36, 0.34, 0.38, 0.3, 0.38, 0.42, 0.56, 0.62, 0.55, 0.5, 0.54, 0.58, 0.68, 0.62, 0.52, 0.44, 0.36, 0.32, 0.3];
/** The two bars that go for a walk before it is over. */
const WALKS = [
  { low: ['C2', 'C3'], over: keys('F3 A3 C4 F4 C4 A3 C4 A3 F3 A3 F3 D3 F3 D3') },
  { low: ['C2', 'B2'], over: keys('G4 B4 D5 F5 D5 B4 D5 B4 G4 B4 D4 F4 E4 D4') },
];

function prelude(): Stereo {
  const lines = [[1, 5], [5, 8], [8, 12], [12, 16], [16, 20], [20, 25], [25, 29], [29, 33]] as const;
  const breaths: Breath[] = lines.map(([a, b], i) => ({ from: (a - 1) * 4, to: (b - 1) * 4, slows: i > 5 ? 0.06 : 0.04, flows: 0.04 }));
  breaths.push({ from: 128, to: 140, slows: 0.34, flows: 0 });
  const time = clock(140, 64, breaths);
  const when = (bar: number, sixteenth = 0) => 0.35 + time((bar - 1) * 4 + sixteenth / 4);
  const somebody = new Player(1722);
  const speed = (bar: number, i: number, voice: number) => {
    const [now, next] = [LEANS[bar - 1]!, LEANS[bar] ?? 0.28];
    const lean = mix(now, next, i / 16) + (i < 8 ? 0.02 : 0);
    return (0.27 + lean * 0.62) * [1.12, 0.96, 0.9, 0.93, 1.04][voice]!;
  };
  CHORDS.forEach((chord, b) => {
    const bar = b + 1;
    for (const half of [0, 8]) {
      somebody.change(when(bar, half), 0.12);
      ORDER.forEach((voice, i) => {
        const at = when(bar, half + i) + (i === 0 ? -0.008 : i === 1 ? 0.01 : 0);
        // The two at the bottom stay down, the others only as long as it takes.
        const until = voice < 2 && i < 2 ? when(bar, half + 8) - 0.02 : when(bar, half + i + 1) + 0.03;
        somebody.press(at, chord[voice]!, speed(bar, half + i, voice), until, 0.0045);
      });
    }
  });
  WALKS.forEach(({ low, over }, w) => {
    const bar = 33 + w;
    somebody.change(when(bar), 0.12);
    low.forEach((name, i) => somebody.press(when(bar, i), key(name), speed(bar, 0, i), when(bar + 1) - 0.03));
    over.forEach((k, i) => {
      if (i === 6) somebody.change(when(bar, 8), 0.12);
      somebody.press(when(bar, i + 2), k, speed(bar, i, 3) * (1 - i * 0.006), when(bar, i + 3) + 0.03, 0.0045);
    });
  });
  const end = when(35);
  somebody.change(end, 0.3);
  somebody.chord(end, keys('C2 C3 E4 G4 C5'), 0.4, end + 9, 0.055);
  const seconds = end + 9.5;
  somebody.up(seconds - 1.6);
  return finish(piano({ notes: somebody.notes, pedal: somebody.feet, seconds, seed: 8, room: { lasts: 1.35, wet: 0.24 } }), seconds);
}

/** Takes out what nobody needs, and lets the end go quietly. */
function finish(it: Stereo, seconds: number): Stereo {
  for (const ear of it) {
    through(ear, ['high', 26], ['low shelf', 140, 0.7, 1.2], ['bell', 330, 0.9, -1.2], ['high shelf', 5200, 0.7, 1.5]);
    const fade = Math.round(1.8 * 44100);
    const end = Math.min(ear.length, Math.round(seconds * 44100));
    for (let i = 0; i < fade; i++) ear[end - 1 - i]! *= (i / fade) ** 1.5;
  }
  return master(it, { lufs: -19 });
}

export const sides = [
  [{ file: 'gymnopedie.mp3', title: 'Gymnopédie No. 1', press: gymnopedie }],
  [{ file: 'prelude-in-c.mp3', title: 'Prelude in C', press: prelude }],
];
