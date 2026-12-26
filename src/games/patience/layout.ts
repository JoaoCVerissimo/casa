import type { Card, Spot, Table } from './rules.ts';

/** Where the cards lie on the table, in metres from its middle: x to the right, z towards whoever plays. */

export const CARD = { wide: 0.082, high: 0.115, thick: 0.0005 } as const;
/** The baize, from its middle to its edge. */
export const EDGE = { x: 0.44, z: 0.37 } as const;
/** From one pile to the next. */
const APART = 0.094;
/** The upper row, and where the piles begin. */
const [ROW, FIRST, LAST] = [-0.288, -0.152, EDGE.z - CARD.high / 2 - 0.008];
/** How much of a card is left to see when another one lies on it: on its back, on its face, and on the waste. */
const [BACK, FACE, FAN] = [0.011, 0.0295, 0.022];

export const column = (i: number): number => (i - 3) * APART;
export const SPOTS: readonly Spot[] = ['stock', 'waste', 'home 0', 'home 1', 'home 2', 'home 3', 'pile 0', 'pile 1', 'pile 2', 'pile 3', 'pile 4', 'pile 5', 'pile 6'];
/** Where a spot is, if nothing lies there. */
export function spot(at: Spot): [x: number, z: number] {
  const [what, n] = at.split(' ');
  return what === 'pile' ? [column(Number(n)), FIRST] : [column(what === 'stock' ? 0 : what === 'waste' ? 1 : 3 + Number(n)), ROW];
}

export interface Laid {
  card: Card;
  spot: Spot;
  x: number;
  z: number;
  /** How many lie under it. */
  over: number;
  /** Whether its face can be seen. */
  up: boolean;
  /** How many somebody picks up with it. */
  many: number;
}

/** All fifty-two of them. */
export function laid(table: Table): Laid[] {
  const all: Laid[] = [];
  const [sx, sz] = spot('stock');
  table.stock.forEach((card, i) => all.push({ card, spot: 'stock', x: sx, z: sz, over: i, up: false, many: 1 }));
  const [wx, wz] = spot('waste');
  // Of those that were turned over together, all can be seen, but only the last one can be taken.
  const seen = Math.min(table.draw, table.waste.length);
  table.waste.forEach((card, i) => all.push({ card, spot: 'waste', x: wx + Math.max(0, i - table.waste.length + seen) * FAN, z: wz, over: i, up: true, many: 1 }));
  table.homes.forEach((n, s) => {
    const [x, z] = spot(`home ${s}`);
    for (let i = 0; i < n; i++) all.push({ card: s * 13 + i, spot: `home ${s}`, x, z, over: i, up: true, many: 1 });
  });
  table.piles.forEach(({ cards, down }, i) => {
    // A long pile moves closer together, so that it stays on the table.
    const wants = down * BACK + Math.max(0, cards.length - down - 1) * FACE;
    const tight = Math.min(1, (LAST - FIRST) / (wants || 1));
    cards.forEach((card, k) => all.push({ card, spot: `pile ${i}`, x: column(i), z: FIRST + (Math.min(k, down) * BACK + Math.max(0, k - down) * FACE) * tight, over: k, up: k >= down, many: cards.length - k }));
  });
  return all;
}

/** What somebody points at: a card, or an empty spot. */
export function pointed(table: Table, x: number, z: number): { spot: Spot; many: number; card: Laid | null } | null {
  const on = (cx: number, cz: number, more = 0) => Math.abs(x - cx) <= CARD.wide / 2 + more && Math.abs(z - cz) <= CARD.high / 2 + more;
  let card: Laid | null = null;
  for (const it of laid(table)) if (on(it.x, it.z) && (!card || it.over > card.over)) card = it;
  if (card) return { spot: card.spot, many: card.many, card };
  const free = SPOTS.find((s) => on(...spot(s), 0.004));
  return free ? { spot: free, many: 0, card: null } : null;
}

/** Where a card would come to lie if it were put there. */
export function next(table: Table, at: Spot): [x: number, z: number] {
  const last = laid(table).filter((l) => l.spot === at).at(-1);
  return at.startsWith('pile') && last ? [last.x, last.z + FACE] : spot(at);
}
