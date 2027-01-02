/**
 * Reads a piece of music the way it is written down in `piece.json`, and says what is played when.
 * CONTRIBUTING.md explains how to write one. Lengths are counted in small steps: a quarter has eight of them.
 */
import { keyOf, pitch, type Pitch } from './notes.ts';

export type Hand = 'right' | 'left';
export type Hands = Hand | 'both';
export const handsOf = (hands: Hands): Hand[] => (hands === 'both' ? ['right', 'left'] : [hands]);

export type Sort = 'w' | 'h' | 'q' | 'e' | 's';
export const QUARTER = 8;
const LONG: Record<Sort, number> = { w: 32, h: 16, q: 8, e: 4, s: 2 };

/** How a piece is written down. One string can hold as many bars as one likes, with `|` between them. */
export interface Lines {
  /** `G major`, or `A minor`. */
  key: string;
  time: string;
  /** How many beats a minute. A beat is what the lower number of the time says. */
  speed: number;
  /** How long the bar before the first one is, if there is one. */
  upbeat?: string;
  right: string[];
  left: string[];
  /** How long the pedal stays down each time, bar by bar. */
  pedal?: string[];
}

export interface Note {
  key: number;
  pitch: Pitch;
  /** 1 is the thumb, on both hands. */
  finger?: number;
  /** It goes on from the one before, so nobody plays it again. */
  held?: boolean;
  /** It goes on into the next one. */
  ties?: boolean;
}
/** One or more notes at the same time, or a rest if there are none. */
export interface Event {
  hand: Hand;
  bar: number;
  at: number;
  long: number;
  sort: Sort;
  dotted: boolean;
  notes: Note[];
}
export interface Bar {
  at: number;
  long: number;
}
export interface Score {
  /** So many sharps, or flats if it is less than nothing. */
  signs: number;
  time: [many: number, of: number];
  speed: number;
  /** The first bar is only the end of one. */
  upbeat: boolean;
  bars: Bar[];
  right: Event[];
  left: Event[];
  pedal: { from: number; to: number }[];
}

/** One key that has to be pressed, when, and for how long. Ties are one long note. */
export interface Stroke {
  key: number;
  pitch: Pitch;
  finger?: number;
  hand: Hand;
  bar: number;
  at: number;
  long: number;
}
/** Everything that is pressed at the same moment. */
export interface Step {
  at: number;
  bar: number;
  strokes: Stroke[];
}

const SIGNS: Record<string, number> = { 'C major': 0, 'G major': 1, 'D major': 2, 'A major': 3, 'F major': -1, 'Bb major': -2, 'Eb major': -3, 'A minor': 0, 'E minor': 1, 'B minor': 2, 'D minor': -1, 'G minor': -2, 'C minor': -3 };

/** Reads `q.`: a quarter and a half. */
function lengthOf(text: string): { sort: Sort; dotted: boolean; long: number } {
  const found = /^([whqes])(\.?)$/.exec(text);
  if (!found) throw new Error(`“${text}” is not a length`);
  const sort = found[1] as Sort;
  const dotted = !!found[2];
  return { sort, dotted, long: LONG[sort] * (dotted ? 1.5 : 1) };
}
const barsIn = (lines: string[]): string[] => lines.join(' | ').split('|').map((bar) => bar.trim());

/** Reads the line of one hand. `E4:q=3` is a quarter with the third finger, `C4+E4:h` are two notes at once, `-:e` is a rest, and a `~` at the end ties it to the next one. */
function read(lines: string[], hand: Hand): { events: Event[]; longs: number[] } {
  const events: Event[] = [];
  const longs: number[] = [];
  let length = lengthOf('q');
  let at = 0;
  let open: Event | undefined;
  barsIn(lines).forEach((text, bar) => {
    const from = at;
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const found = /^(-|[A-G][#b]?\d(?:\+[A-G][#b]?\d)*)(?::([whqes]\.?))?(?:=([1-5](?:\.[1-5])*))?(~?)$/.exec(word);
      if (!found) throw new Error(`Bar ${bar + 1}, ${hand} hand: “${word}” cannot be read`);
      const [, names, long, fingers, tie] = found as unknown as [string, string, string | undefined, string | undefined, string];
      if (long) length = lengthOf(long);
      const all = fingers?.split('.').map(Number) ?? [];
      const notes = names === '-' ? [] : names.split('+').map((name, i): Note => {
        const it = pitch(name);
        const key = keyOf(it);
        const held = !!open?.notes.some((n) => n.key === key && n.ties);
        return { key, pitch: it, finger: all[i], ...(held && { held }), ...(tie && { ties: true }) };
      });
      if (all.length && all.length !== notes.length) throw new Error(`Bar ${bar + 1}, ${hand} hand: “${word}” has ${notes.length} notes and ${all.length} fingers`);
      events.push((open = { hand, bar, at, ...length, notes: notes.sort((a, b) => a.key - b.key) }));
      at += length.long;
    }
    longs.push(at - from);
  });
  return { events, longs };
}

/** Reads all of it, and complains if something does not add up. */
export function score({ key, time, speed, upbeat, right, left, pedal = [] }: Lines): Score {
  const signs = SIGNS[key];
  if (signs === undefined) throw new Error(`“${key}” is not a key that the house knows`);
  const [many, of] = time.split('/').map(Number) as [number, number];
  if (!many || ![2, 4, 8].includes(of)) throw new Error(`“${time}” is not a time`);
  const full = (many * 32) / of;
  const [r, l] = [read(right, 'right'), read(left, 'left')];
  // Sometimes only one hand has something to do.
  const lead = right.length ? r : l;
  if (right.length && left.length && r.longs.length !== l.longs.length) throw new Error(`The right hand has ${r.longs.length} bars, and the left one ${l.longs.length}`);
  const first = upbeat ? lengthOf(upbeat).long : 0;
  const bars: Bar[] = [];
  let at = 0;
  lead.longs.forEach((long, i) => {
    // What the piece begins with is missing in its last bar.
    const may = !i && first ? [first] : i === lead.longs.length - 1 && first ? [full, full - first] : [full];
    for (const [hand, it] of [...(right.length ? [['right', r.longs[i]!] as const] : []), ...(left.length ? [['left', l.longs[i]!] as const] : [])]) if (!may.includes(it) || it !== long) throw new Error(`Bar ${i + 1}, ${hand} hand: it is ${it / QUARTER} quarters long, and should be ${may[0]! / QUARTER}`);
    bars.push({ at, long });
    at += long;
  });
  const down: Score['pedal'] = [];
  let foot = 0;
  for (const text of pedal.length ? barsIn(pedal) : []) for (const word of text.split(/\s+/).filter(Boolean)) {
    const { long } = lengthOf(word.replace(/^-/, ''));
    if (!word.startsWith('-')) down.push({ from: foot, to: foot + long });
    foot += long;
  }
  if (pedal.length && foot !== at) throw new Error(`The foot has ${foot / QUARTER} quarters to do, and the piece has ${at / QUARTER}`);
  return { signs, time: [many, of], speed, upbeat: !!first, bars, right: r.events, left: l.events, pedal: down };
}

/** How many bars there are, the way people count them: what comes before the first one has no number. */
export const numberOf = ({ upbeat }: Score, bar: number): number => bar + (upbeat ? 0 : 1);

/** Everything some hands have to press, in the order it comes. */
export function strokes(it: Score, hands: Hands = 'both'): Stroke[] {
  const all: Stroke[] = [];
  for (const hand of handsOf(hands)) {
    const open = new Map<number, Stroke>();
    for (const { notes, at, long, bar } of it[hand]) for (const { key, pitch, finger, held } of notes) {
      const before = held && open.get(key);
      if (before) before.long += long;
      else {
        const stroke: Stroke = { key, pitch, finger, hand, bar, at, long };
        open.set(key, stroke);
        all.push(stroke);
      }
    }
  }
  return all.sort((a, b) => a.at - b.at || a.key - b.key);
}
/** The same, with everything together that is pressed at the same moment. */
export function steps(it: Score, hands: Hands = 'both'): Step[] {
  const all: Step[] = [];
  for (const stroke of strokes(it, hands)) {
    const last = all.at(-1);
    if (last?.at === stroke.at) last.strokes.push(stroke);
    else all.push({ at: stroke.at, bar: stroke.bar, strokes: [stroke] });
  }
  return all;
}

/** How long one step of the count takes, in seconds. `pace` is 1 for the speed the piece should have. */
export const tickOf = ({ speed, time }: Score, pace = 1): number => 60 / (speed * pace) / (32 / time[1]);
/** When the metronome clicks within some bars, and which of its clicks are the first of a bar. */
export function clicks({ bars, time, upbeat }: Score, from = 0, to = bars.length - 1): { at: number; first: boolean }[] {
  const beat = 32 / time[1];
  return bars.slice(from, to + 1).flatMap(({ at, long }, i) => {
    // The bar before the first one counts from its end.
    const shift = upbeat && from + i === 0 ? (time[0] * beat - long) / beat : 0;
    return Array.from({ length: Math.ceil(long / beat) }, (_, k) => ({ at: at + k * beat, first: k + shift === 0 }));
  });
}
/** How many beats somebody counts before they begin: a whole bar, and what the first one leaves out. At least three, so that nobody is taken by surprise. */
export function countIn({ bars, time }: Score, from = 0): number {
  const beat = 32 / time[1];
  const missing = Math.round((time[0] * beat - bars[from]!.long) / beat);
  const many = time[0] + (from === 0 ? missing % time[0] : 0);
  return many < 3 ? many + time[0] : many;
}
