/**
 * Works out where everything goes on a page of music. Nothing in here knows about the page of a browser: it only says
 * which sign belongs where, measured in spaces between two lines. `draw.ts` makes a picture out of it.
 */
import { rung, type Pitch } from '../notes.ts';
import { handsOf, numberOf, type Event, type Hand, type Hands, type Score } from '../score.ts';
import type { Glyph } from './glyphs.ts';

/** `of` is the note it belongs to, so that it can change its colour: `right-16` is what the right hand begins at 16. */
export type Mark = { of?: string } & (
  | { kind: 'line'; x: number; y: number; to: [x: number, y: number]; thick: number; staff?: boolean }
  | { kind: 'glyph'; name: Glyph; x: number; y: number; key?: number; upside?: boolean; small?: boolean }
  | { kind: 'shape'; points: [x: number, y: number][] }
  | { kind: 'curve'; from: [number, number]; to: [number, number]; bow: number }
  | { kind: 'text'; x: number; y: number; text: string; role: 'finger' | 'name' | 'number' | 'time' }
);
/** One line of music, with one staff or two. */
export interface System {
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** Where the top line of each staff is. */
  staves: Partial<Record<Hand, number>>;
  /** From which bar to which. */
  from: number;
  to: number;
}
export interface Sheet {
  width: number;
  height: number;
  marks: Mark[];
  systems: System[];
  /** Where something begins: for every moment the line it is on, and how far along. */
  moments: Map<number, { system: number; x: number }>;
  /** Where each bar is. */
  bars: { system: number; from: number; to: number }[];
}
export interface How {
  /** In spaces. */
  width: number;
  hands?: Hands;
  fingers?: boolean;
  /** What is written underneath each note. */
  name?: (pitch: Pitch) => string;
  /** Only from this bar to that one. */
  from?: number;
  to?: number;
}

/** The lowest line of each staff, in steps: an E, and a G. */
const FLOOR: Record<Hand, number> = { right: 30, left: 18 };
/** How far below the top line of its staff a note is. */
export const down = (hand: Hand, pitch: Pitch): number => 4 - (rung(pitch) - FLOOR[hand]) / 2;

/** Sharps and flats at the beginning of a line: which step, and how far down. */
const SHARPS = [[3, 0], [0, 1.5], [4, -0.5], [1, 1], [5, 2.5], [2, 0.5], [6, 2]] as const;
const FLATS = [[6, 2], [2, 0.5], [5, 2.5], [1, 1], [4, 3], [0, 1.5], [3, 3.5]] as const;
const signsOf = (signs: number) => (signs < 0 ? FLATS : SHARPS).slice(0, Math.abs(signs));

/** How much room there is until the next note. Twice as long does not need twice as much. */
const roomFor = (long: number): number => 1.15 + 1.25 * Math.log2(long);
const [HEAD, STEM, BEAM] = [0.6, 3.4, 0.5];

interface Group {
  events: Event[];
  up: boolean;
}

/** Notes that share a beam: eighths and shorter ones, within a beat. In three eight and six eight, a beat has three of them. */
export function groups(events: Event[], { bars, time }: Score): Event[][] {
  const beat = time[1] === 8 ? 12 : 8;
  const full = (time[0] * 32) / time[1];
  const all: Event[][] = [];
  let last = '';
  for (const it of events) {
    const bar = bars[it.bar]!;
    const at = it.at - bar.at + (it.bar === 0 ? full - bar.long : 0);
    const name = it.notes.length && (it.sort === 'e' || it.sort === 's') ? `${it.bar} ${Math.floor(at / beat)}` : '';
    if (name && name === last) all.at(-1)!.push(it);
    else all.push([it]);
    last = name;
  }
  return all;
}

/** Which signs are needed in front of which notes: whatever is not at the beginning of the line, and has not been said in this bar. */
export function accidentals(events: Event[], signs: number): Map<Event, Map<number, -1 | 0 | 1>> {
  const usual = new Map<number, number>(signsOf(signs).map(([step]) => [step, Math.sign(signs)]));
  const all = new Map<Event, Map<number, -1 | 0 | 1>>();
  let bar = -1;
  let said = new Map<number, number>();
  for (const it of events) {
    if (it.bar !== bar) [bar, said] = [it.bar, new Map()];
    for (const { pitch, held } of it.notes) {
      const line = rung(pitch);
      // A note that only goes on does not say it again.
      if (held || (said.get(line) ?? usual.get(pitch.step) ?? 0) === pitch.shift) continue;
      said.set(line, pitch.shift);
      all.set(it, (all.get(it) ?? new Map()).set(line, pitch.shift));
    }
  }
  return all;
}

export function engrave(score: Score, how: How): Sheet {
  const { width, hands = 'both', fingers = true, name, from: first = 0, to: last = score.bars.length - 1 } = how;
  const playing = handsOf(hands).filter((hand) => score[hand].length);
  const order = playing.length ? playing : (['right'] as Hand[]);
  const events = Object.fromEntries(order.map((hand) => [hand, score[hand]])) as Record<Hand, Event[]>;
  const signs = Object.fromEntries(order.map((hand) => [hand, accidentals(events[hand], score.signs)])) as Record<Hand, ReturnType<typeof accidentals>>;
  const brace = order.length > 1 ? 1.1 : 0;
  const header = (time: boolean) => brace + 3.4 + signsOf(score.signs).length * 0.95 + (time ? 2.1 : 0);

  // How much room every bar needs, and where in it everything begins.
  const wanted = score.bars.slice(first, last + 1).map((bar, i) => {
    const here = order.flatMap((hand) => events[hand].filter((e) => e.bar === first + i));
    const times = [...new Set(here.map((e) => e.at))].sort((a, b) => a - b);
    const signed = (at: number) => (here.some((e) => e.at === at && signs[e.hand].get(e)) ? 0.85 : 0);
    let x = 1.3 + signed(times[0]!);
    const at = new Map<number, number>();
    times.forEach((t, k) => {
      at.set(t, x);
      const next = times[k + 1];
      const wordy = name ? Math.max(0, ...here.filter((e) => e.at === t).flatMap((e) => e.notes.map((n) => name(n.pitch).length))) * 0.62 + 0.5 : 0;
      x += Math.max(roomFor((next ?? bar.at + bar.long) - t) + (next === undefined ? 0 : signed(next)), wordy);
    });
    return { long: x, at };
  });
  const rows: { from: number; to: number }[] = [];
  let used = Infinity;
  wanted.forEach(({ long }, i) => {
    if (used + long > width) {
      rows.push({ from: i, to: i });
      used = header(rows.length === 1) + long;
    } else {
      rows.at(-1)!.to = i;
      used += long;
    }
  });

  const marks: Mark[] = [];
  const systems: System[] = [];
  const moments: Sheet['moments'] = new Map();
  const bars: Sheet['bars'] = [];
  let top = 0;
  rows.forEach((row, n) => {
    const begins = header(!n);
    const some = wanted.slice(row.from, row.to + 1);
    const need = some.reduce((sum, w) => sum + w.long, 0);
    // The last line is not pulled apart if there is only little on it.
    const stretch = Math.min((width - begins - 0.2) / need, n === rows.length - 1 && n ? 1.35 : 2.4);
    const right = begins + need * stretch;
    const own: Record<Hand, Mark[]> = { right: [], left: [] };
    /** How far up and down it goes, from the top line of a staff. */
    const reach: Record<Hand, [number, number]> = { right: [-0.6, 4.4], left: [-0.6, 4.4] };
    const grows = (hand: Hand, ...ys: number[]) => (reach[hand] = [Math.min(reach[hand][0], ...ys), Math.max(reach[hand][1], ...ys)]);
    let x = begins;
    const edges: number[] = [];
    some.forEach(({ long, at }, k) => {
      bars.push({ system: n, from: x, to: x + long * stretch });
      for (const [t, dx] of at) moments.set(t, { system: n, x: x + 1.3 + (dx - 1.3) * stretch });
      x += long * stretch;
      edges[k] = x;
    });
    for (const hand of order) {
      const put = (...it: Mark[]) => own[hand].push(...it);
      for (let k = 0; k < 5; k++) put({ kind: 'line', x: brace, y: k, to: [right, k], thick: 0.11, staff: true });
      put({ kind: 'glyph', name: hand === 'right' ? 'treble' : 'bass', x: brace + 0.5, y: 0 });
      grows(hand, ...(hand === 'right' ? [-1.5, 5.5] : []));
      signsOf(score.signs).forEach(([, y], k) => put({ kind: 'glyph', name: score.signs < 0 ? 'flat' : 'sharp', x: brace + 3.75 + k * 0.95, y: y + (hand === 'left' ? 1 : 0) }));
      if (!n) score.time.forEach((digit, k) => put({ kind: 'text', x: begins - 1, y: 1.97 + k * 2, text: String(digit), role: 'time' }));
      const mine = events[hand].filter((e) => e.bar >= first + row.from && e.bar <= first + row.to);
      const xOf = (e: Event) => moments.get(e.at)!.x;
      for (const some of groups(mine, score)) {
        const lead = some[0]!;
        if (!lead.notes.length) {
          const whole = lead.long === score.bars[lead.bar]!.long;
          const bar = bars.at(-1 - (first + row.to - lead.bar))!;
          const at = whole ? (bar.from + bar.to) / 2 : xOf(lead);
          put({ kind: 'glyph', name: `rest${whole ? 'w' : lead.sort}`, x: at, y: 0, of: idOf(lead) });
          if (lead.dotted && !whole) put({ kind: 'glyph', name: 'dot', x: at + 1, y: 1.5, of: idOf(lead) });
          continue;
        }
        const ys = some.flatMap((e) => e.notes.map((it) => down(hand, it.pitch)));
        // The stem points to where there is more room.
        const group: Group = { events: some, up: Math.max(...ys) - 2 >= 2 - Math.min(...ys) && Math.max(...ys) !== 2 };
        stems(group, hand, xOf, put, (...y) => grows(hand, ...y));
        for (const e of some) heads(e, hand, xOf(e), group.up, signs[hand].get(e), put, (...y) => grows(hand, ...y));
        ties(some, hand, mine, xOf, group.up, right, put);
      }
      // Fingers above the right hand and below the left one, each as close as the notes let them.
      if (fingers) for (const e of mine) {
        const all = e.notes.filter((it) => it.finger && !it.held);
        if (!all.length) continue;
        const ends = own[hand].flatMap((m) => (m.of === idOf(e) ? (m.kind === 'line' ? [m.y, m.to[1]] : m.kind === 'glyph' && m.name !== 'dot' ? [m.y - 0.4, m.y + 0.4] : []) : []));
        // The highest note is on top, whichever hand it is.
        [...all].reverse().forEach((it, k) => {
          const y = hand === 'right' ? Math.min(-0.3, ...ends) - 0.55 - (all.length - 1 - k) * 1.25 : Math.max(4.3, ...ends) + 1.45 + k * 1.25;
          put({ kind: 'text', x: xOf(e), y, text: String(it.finger), role: 'finger', of: idOf(e) });
          grows(hand, y - 1, y + 0.3);
        });
      }
      if (name) {
        const y = reach[hand][1] + 1.4;
        for (const e of mine) {
          const all = e.notes.filter((it) => !it.held);
          all.forEach((it, k) => put({ kind: 'text', x: xOf(e), y: y + (all.length - 1 - k) * 1.25, text: name(it.pitch), role: 'name', of: idOf(e) }));
          if (all.length) grows(hand, y + (all.length - 1) * 1.25 + 0.3);
        }
      }
    }
    // Now it is known how much room each staff takes, so they can be put one below the other.
    const staves: System['staves'] = {};
    let y = top + 0.4 + (n || score.upbeat ? 0.6 : 0);
    for (const hand of order) {
      staves[hand] = y - reach[hand][0];
      y = staves[hand]! + Math.max(reach[hand][1], order.length > 1 && hand === 'right' ? 6.6 : 0) + 0.6;
      for (const m of own[hand]) marks.push(lowered(m, staves[hand]!));
    }
    const [high, low] = [staves[order[0]!]!, staves[order.at(-1)!]! + 4];
    const post = (at: number, thick = 0.13) => marks.push({ kind: 'line', x: at, y: high - 0.05, to: [at, low + 0.05], thick });
    edges.forEach((at, k) => {
      const end = first + row.from + k === score.bars.length - 1;
      if (end) post(at - 0.75);
      post(end ? at - 0.2 : at, end ? 0.45 : 0.13);
    });
    if (order.length > 1) {
      post(brace);
      const middle = (high + low) / 2;
      for (const s of [-1, 1]) marks.push({ kind: 'curve', from: [brace - 0.3, middle + (s * (low - high)) / 2], to: [brace - 0.9, middle], bow: s * 0.5 });
    }
    const number = numberOf(score, first + row.from);
    if (number > 1) marks.push({ kind: 'text', x: brace + 0.2, y: high - (reach[order[0]!][0] < -1 ? 1.7 : 0.9), text: String(number), role: 'number' });
    const [begin, end] = [score.bars[first + row.from]!.at, score.bars[first + row.to]!.at + score.bars[first + row.to]!.long];
    const feet = score.pedal.filter((p) => p.from < end && p.to > begin);
    if (feet.length && hands !== 'right') {
      const line = y + 0.6;
      const xAt = (t: number) => (t >= end ? right - 0.4 : t <= begin && !moments.has(t) ? begins : (moments.get(t)?.x ?? begins));
      for (const { from, to } of feet) {
        const [a, b] = [xAt(Math.max(from, begin)), xAt(to) - (to < end ? 0.55 : 0)];
        marks.push({ kind: 'line', x: a, y: line, to: [b, line], thick: 0.13 });
        if (from >= begin) marks.push({ kind: 'line', x: a, y: line, to: [a, line - 0.8], thick: 0.13 });
        if (to <= end) marks.push({ kind: 'line', x: b, y: line, to: [b, line - 0.8], thick: 0.13 });
      }
      y = line + 0.5;
    }
    systems.push({ top, bottom: y, left: begins, right, staves, from: first + row.from, to: first + row.to });
    top = y + 1;
  });
  return { width, height: top - 0.6, marks, systems, moments, bars };
}

export const idOf = ({ hand, at }: Pick<Event, 'hand' | 'at'>): string => `${hand}-${at}`;

function lowered(it: Mark, by: number): Mark {
  if (it.kind === 'line') return { ...it, y: it.y + by, to: [it.to[0], it.to[1] + by] };
  if (it.kind === 'shape') return { ...it, points: it.points.map(([x, y]) => [x, y + by]) };
  if (it.kind === 'curve') return { ...it, from: [it.from[0], it.from[1] + by], to: [it.to[0], it.to[1] + by] };
  return { ...it, y: it.y + by };
}

type Put = (...it: Mark[]) => void;

/** The heads of one moment, with everything that belongs to them: short lines above or below the staff, signs and dots. */
function heads(e: Event, hand: Hand, x: number, up: boolean, signs: Map<number, -1 | 0 | 1> | undefined, put: Put, grows: (...y: number[]) => void): void {
  const of = idOf(e);
  const glyph: Glyph = e.sort === 'w' ? 'whole' : e.sort === 'h' ? 'half' : 'black';
  // Two notes right next to each other do not fit on the same side of the stem.
  const aside = new Set<number>();
  const order = up ? e.notes : [...e.notes].reverse();
  order.forEach((it, i) => {
    const before = order[i - 1];
    if (before && Math.abs(rung(it.pitch) - rung(before.pitch)) === 1 && !aside.has(before.key)) aside.add(it.key);
  });
  let taken = -99;
  let back = 0;
  for (const it of [...e.notes].reverse()) {
    const y = down(hand, it.pitch);
    const at = x + (aside.has(it.key) ? (up ? 1.12 : -1.12) : 0);
    put({ kind: 'glyph', name: glyph, x: at, y, key: it.key, of });
    grows(y - 0.5, y + 0.5);
    const wide = e.sort === 'w' ? 1.35 : 1.1;
    for (let line = 5; line <= y; line++) put({ kind: 'line', x: at - wide, y: line, to: [at + wide, line], thick: 0.14, of });
    for (let line = -1; line >= y; line--) put({ kind: 'line', x: at - wide, y: line, to: [at + wide, line], thick: 0.14, of });
    if (e.dotted) put({ kind: 'glyph', name: 'dot', x: x + (aside.size && up ? 2.3 : 1.15), y: y % 1 ? y : y - 0.5, of });
    const sign = signs?.get(rung(it.pitch));
    if (sign === undefined) continue;
    // Signs that would lie on top of each other take a step back.
    back = y - taken < 2.6 ? back + 1 : 0;
    taken = y;
    put({ kind: 'glyph', name: sign ? (sign < 0 ? 'flat' : 'sharp') : 'natural', x: x - (aside.size && !up ? 2.35 : 1.35) - back * 0.95, y, of });
  }
}

/** Stems, and beams or flags at their ends. */
function stems({ events, up }: Group, hand: Hand, xOf: (e: Event) => number, put: Put, grows: (...y: number[]) => void): void {
  if (events[0]!.sort === 'w') return;
  const s = up ? -1 : 1;
  const all = events.map((e) => {
    const ys = e.notes.map((it) => down(hand, it.pitch));
    const [high, low] = [Math.min(...ys), Math.max(...ys)];
    // It reaches the middle of the staff, however far outside the note is.
    const near = up ? Math.min(high - STEM, 2) : Math.max(low + STEM, 2);
    return { e, x: xOf(e) - s * (HEAD - 0.05), from: up ? low : high, near, inner: up ? high : low, tip: near };
  });
  if (all.length > 1) {
    const [a, b] = [all[0]!, all.at(-1)!];
    const long = b.x - a.x;
    const rise = Math.max(-1, Math.min(1, (b.inner - a.inner) * 0.4)) / long;
    const line = (x: number) => a.near + (x - a.x) * rise;
    // All of them have to be long enough, so the one that is closest to the beam moves it.
    const by = all.reduce((most, it) => (up ? Math.min(most, it.inner - 2.7 - line(it.x)) : Math.max(most, it.inner + 2.7 - line(it.x))), 0);
    for (const it of all) it.tip = line(it.x) + by;
    const beam = (x0: number, x1: number, deep: number) => {
      const y = (x: number) => line(x) + by - s * deep * 0.78;
      put({ kind: 'shape', points: [[x0, y(x0)], [x1, y(x1)], [x1, y(x1) - s * BEAM], [x0, y(x0) - s * BEAM]] });
    };
    beam(a.x - 0.05, b.x + 0.05, 0);
    all.forEach((it, i) => {
      if (it.e.sort !== 's') return;
      const next = all[i + 1];
      if (next?.e.sort === 's') beam(it.x - 0.05, next.x + 0.05, 1);
      // One alone has a short one, towards the note it belongs to.
      else if (all[i - 1]?.e.sort !== 's') beam(next && !i ? it.x : it.x - 1, next && !i ? it.x + 1 : it.x, 1);
    });
  } else {
    const [{ e, x, tip }] = all as [(typeof all)[0]];
    const many = e.sort === 'e' ? 1 : e.sort === 's' ? 2 : 0;
    for (let k = 0; k < many; k++) put({ kind: 'glyph', name: 'flag', x, y: tip - s * k * 0.8, upside: !up, of: idOf(e) });
  }
  for (const { e, x, from, tip } of all) {
    put({ kind: 'line', x, y: from, to: [x, tip], thick: 0.13, of: idOf(e) });
    grows(tip, tip);
  }
}

/** A bow from a note to the one it goes on in. If that is on another line, each of them gets half of it. */
function ties(events: Event[], hand: Hand, line: Event[], xOf: (e: Event) => number, up: boolean, right: number, put: Put): void {
  const bow = up ? 1 : -1;
  for (const e of events) for (const it of e.notes) {
    const y = down(hand, it.pitch) + bow * 0.65;
    const next = line[line.indexOf(e) + 1];
    if (it.ties) put({ kind: 'curve', from: [xOf(e) + 0.35, y], to: [next ? xOf(next) - 0.35 : right + 0.3, y], bow: bow * 0.75, of: idOf(e) });
    if (it.held && line.indexOf(e) === 0) put({ kind: 'curve', from: [xOf(e) - 1.9, y], to: [xOf(e) - 0.35, y], bow: bow * 0.6, of: idOf(e) });
  }
}
