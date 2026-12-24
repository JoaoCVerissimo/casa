import { candles, peak } from '../../lib/market';
import { NICHE, POST, rows, type Row } from '../plan';
import { books, shade, SUBJECTS, volumes } from './volumes';

/**
 * Where everything stands on the north wall, in metres. The 3D books and the buttons over them both
 * come from here, so they cannot disagree.
 */

export interface Standing {
  row: Row;
  /** Metres along the wall, from its left end to the left side of the book. */
  along: number;
  wide: number;
  high: number;
  deep: number;
}

const find = (shelf: number): Row => rows.find((r) => r.wall.id === 'north' && r.level === NICHE.level && r.shelf === shelf && r.from <= NICHE.from && r.to >= NICHE.to)!;
/** Clear of the posts on either side, which stand out in front of the books. */
const from = NICHE.from + POST.half + 0.035;
const to = NICHE.to - POST.half - 0.035;

/** The chart: one book a month. They get thinner once there are more than the shelf can take. */
export const chart = {
  row: find(NICHE.shelf),
  along: from,
  step: Math.min(0.025, 2.6 / candles.length),
};
export const months = candles.map((candle, i) => ({
  candle,
  colour: shade(i / (candles.length - 1)),
  high: 0.02 + (candle.close / peak) * 0.67,
}));
export const wide = chart.step * months.length;

const AIR = 0.0018;
/** What a volume measures, from the numbers it was given as a flat drawing. */
const metres = volumes.map((v) => ({ wide: v.width * 0.00172, high: v.height * 0.00085, deep: 0.23 }));
/** The space kept for whatever comes next. */
const NEXT = 0.075;

/** The shelves volumes fill, one after the other. */
const shelves = [2, 1, 0].map(find);

const nth = volumes.map((_, i) => i);
const orders = {
  date: nth,
  subject: [...nth].sort((a, b) => SUBJECTS.indexOf(volumes[a]!.subject) - SUBJECTS.indexOf(volumes[b]!.subject) || a - b),
  title: [...nth].sort((a, b) => volumes[a]!.spine.localeCompare(volumes[b]!.spine)),
  size: [...nth].sort((a, b) => volumes[b]!.width * volumes[b]!.height - volumes[a]!.width * volumes[a]!.height),
};
export type Order = keyof typeof orders;

export interface Arrangement {
  /** By number of the volume, not by place on the shelf. */
  standing: Standing[];
  /** The volumes from left to right. */
  sequence: number[];
  next: Standing;
  /** Where each subject starts, when that is the order. */
  labels: { text: string; row: Row; along: number }[];
}

export function arrange(by: Order): Arrangement {
  const standing: Standing[] = [];
  const labels: Arrangement['labels'] = [];
  let shelf = 0;
  let u = from;
  const room = (wide: number) => {
    if (u + wide > to && shelf < shelves.length - 1) {
      shelf++;
      u = from;
    }
  };
  let subject = '';
  for (const i of orders[by]) {
    const size = metres[i]!;
    if (by === 'subject' && volumes[i]!.subject !== subject) {
      subject = volumes[i]!.subject;
      if (u > from) u += 0.034;
      room(size.wide);
      labels.push({ text: subject, row: shelves[shelf]!, along: u });
    }
    room(size.wide);
    standing[i] = { row: shelves[shelf]!, along: u, ...size };
    u += size.wide + AIR;
  }
  room(NEXT);
  return { standing, sequence: orders[by], labels, next: { row: shelves[shelf]!, along: u + 0.006, wide: NEXT, high: 0.31, deep: 0.2 } };
}

/** Everything that has to be in the picture when you stand in front of the shelf. */
const all = Object.keys(orders).map((by) => arrange(by as Order));
const lowest = Math.min(...all.map((a) => shelves.indexOf(a.next.row)).map((i) => shelves[i]!.foot));

/** João's own reading gets the first shelf the volumes leave free. */
export const reading: Standing[] = [];
{
  let shelf = shelves.findIndex((s) => s.foot === lowest) + 1;
  let u = from;
  for (const b of books) {
    // As thick as the title needs, in one line or two.
    const size = { wide: b.title.length > 22 ? 0.062 : 0.04, high: b.height * 0.00085, deep: 0.2 };
    if (u + size.wide > to) {
      shelf++;
      u = from;
    }
    if (!shelves[shelf]) break;
    reading.push({ row: shelves[shelf]!, along: u, ...size });
    u += size.wide + AIR;
  }
}

/** The part of the wall worth looking at from close by. */
export const region = {
  left: from,
  right: Math.max(from + wide, ...all.map((a) => a.next.along + a.next.wide)),
  top: chart.row.foot + chart.row.clear,
  bottom: Math.min(lowest, ...reading.map((r) => r.row.foot)),
};

/** The shelves old books have to stay off, whatever the order. */
export const taken = [
  { row: chart.row, from: chart.row.from, to: chart.row.to },
  ...shelves.flatMap((row) => {
    const ends = [
      ...all.flatMap((a) => [...a.standing, a.next]).filter((s) => s.row === row),
      ...reading.filter((s) => s.row === row),
    ].map((s) => s.along + s.wide);
    return ends.length ? [{ row, from: NICHE.from, to: Math.max(...ends) + 0.01 }] : [];
  }),
];
