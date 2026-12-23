/**
 * Where the music is on a side of a record. Every moment of it has two addresses: how many seconds it is
 * from the first note, and how far from the middle of the record the needle is by then. Seconds are always
 * those at the speed the record was made for.
 *
 * Nothing in here knows about sound or pictures, so the sound thread can use it, and so can the tests.
 */

/** A record of twelve inches, in metres from its middle. */
export const DISC = { edge: 0.1508, lead: 0.149, first: 0.1462, last: 0.0605, locked: 0.0585, label: 0.05, hole: 0.0036 } as const;

/** The platter: its middle as seen from the middle of the player, and its size. */
export const PLATTER = { x: -0.06, z: 0.004, r: 0.156 } as const;

/** How long it takes from the edge to the first note, and how long it is quiet between two pieces. */
export const LEAD = 2.6;
export const GAP = 2;
/** How far the needle moves with every turn, at the most, and how wide the shiny band between two pieces is. */
const PITCH = 0.0004;
const BAND = 0.0013;

export interface Side {
  /** How long one turn takes. */
  turn: number;
  tracks: { from: number; to: number }[];
  /** The last note is over. */
  end: number;
  /** From here on, the groove goes in a circle and never ends. */
  out: number;
  /** Seconds, and how far out the needle is then. In between it goes straight on. */
  knots: [seconds: number, r: number][];
}

/** Cuts one side of a record. `rpm` is how many turns a minute it is made for. */
export function cut(tracks: readonly number[], rpm: number): Side {
  const turn = 60 / (rpm === 33 ? 100 / 3 : rpm);
  const music = tracks.reduce((sum, s) => sum + s, 0);
  const bands = Math.max(0, tracks.length - 1) * BAND;
  // Nobody wants the needle to run out of record, so long sides have fine grooves.
  const pitch = Math.min(PITCH, (DISC.first - DISC.last - bands) / Math.max(1, music / turn));
  const side: Side = { turn, tracks: [], end: 0, out: 0, knots: [[-LEAD, DISC.lead], [0, DISC.first]] };
  let [at, r] = [0, DISC.first as number];
  tracks.forEach((seconds, i) => {
    if (i) side.knots.push([(at += GAP), (r -= BAND)]);
    side.tracks.push({ from: at, to: at + seconds });
    side.knots.push([(at += seconds), (r -= (seconds / turn) * pitch)]);
  });
  side.end = at;
  // Then it goes in fast.
  const turns = Math.min(3.2, Math.max(1.2, (r - DISC.locked) / 0.012));
  side.out = at + turns * turn;
  side.knots.push([side.out, DISC.locked]);
  return side;
}

/** Finds `x` in one column of the knots, and gives back what the other one says. */
function between(knots: Side['knots'], x: number, from: 0 | 1, to: 0 | 1): number {
  // Seconds go up along the list, and the way to the middle gets shorter.
  const before = (a: number, b: number) => (from ? a > b : a < b);
  if (!before(knots[0]![from], x)) return knots[0]![to];
  for (let i = 1; i < knots.length; i++) {
    const [a, b] = [knots[i - 1]!, knots[i]!];
    if (!before(b[from], x)) return a[to] + ((x - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
  }
  return knots.at(-1)![to];
}

export const radiusAt = (side: Side, seconds: number): number => between(side.knots, seconds, 0, 1);
export const secondsAt = (side: Side, r: number): number => between(side.knots, r, 1, 0);

/** Which piece it is, or -1 where there is none. */
export const trackAt = (side: Side, seconds: number): number => side.tracks.findIndex(({ from, to }) => seconds >= from && seconds < to);

/** The piece somebody would name: the one that plays, or else the next one. After the last there is only that. */
export const nearest = (side: Side, seconds: number): number => {
  const next = side.tracks.findIndex(({ to }) => seconds < to);
  return next < 0 ? side.tracks.length - 1 : next;
};

/* The arm ------------------------------------------------------------------------------------- */

/** What the arm turns around, from the middle of the player. */
export const PIVOT = { x: 0.15, z: -0.105 } as const;
const across = [PIVOT.x - PLATTER.x, PLATTER.z - PIVOT.z] as const;
const AWAY = Math.hypot(...across);
/** From the pivot to the needle. That is a bit more than to the middle of the record, so that the needle lies in the groove as straight as it can. */
export const ARM = AWAY + 0.017;
const MIDDLE = Math.atan2(...across);

/** How far the arm has swung, in radians: 0 points at the visitor, and the record is on the side where it is more. */
export const REST = -0.02;
export function swingAt(r: number): number {
  return MIDDLE - Math.acos(Math.min(1, Math.max(-1, (AWAY ** 2 + ARM ** 2 - r ** 2) / (2 * AWAY * ARM))));
}
/** How far from the middle of the record that puts the needle. */
export function reachOf(swing: number): number {
  return Math.sqrt(Math.max(0, AWAY ** 2 + ARM ** 2 - 2 * AWAY * ARM * Math.cos(MIDDLE - swing)));
}
/** Where the needle is, from the middle of the player. */
export const needleAt = (swing: number): [x: number, z: number] => [PIVOT.x - Math.sin(swing) * ARM, PIVOT.z + Math.cos(swing) * ARM];
/** How far the arm can go. */
export const FAR = swingAt(DISC.label + 0.004);
