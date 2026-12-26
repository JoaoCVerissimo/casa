import { BALL, BED, POCKETS, step, strike, type Ball } from './physics.ts';

/** A ball that could go straight into a pocket. */
export interface Chance {
  ball: number;
  pocket: number;
  /** Where to aim, in radians, and how hard to play it, from 0 to 1. */
  way: number;
  power: number;
  /** How difficult that is. More is worse. */
  hard: number;
}

/** How far a point is from the straight line between two others. */
function beside(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

/**
 * Looks for them, the easiest one first. It is for whoever cannot see the table, or has no idea where to begin. It does
 * not know about cushions, so there may be more than it finds.
 */
export function chances(balls: readonly Ball[]): Chance[] {
  const white = balls.find((b) => b.id === 0)!;
  const all: Chance[] = [];
  if (white.gone) return all;
  for (const b of balls) {
    if (b.gone || b === white) continue;
    POCKETS.forEach(({ at: [px, py] }, pocket) => {
      const side = Math.abs(px) < 0.1;
      const far = Math.hypot(px - b.x, py - b.y);
      const [dx, dy] = [(px - b.x) / far, (py - b.y) / far];
      // Nobody gets into the pockets at the side from along the cushion.
      if (side && Math.abs(dy) < 0.62) return;
      // Where the white one has to be when it touches the other.
      const [gx, gy] = [b.x - dx * 2 * BALL, b.y - dy * 2 * BALL];
      if (Math.abs(gx) > BED.long / 2 - BALL || Math.abs(gy) > BED.wide / 2 - BALL) return;
      const near = Math.hypot(gx - white.x, gy - white.y);
      const cut = ((gx - white.x) * dx + (gy - white.y) * dy) / (near || 1);
      if (cut < 0.36) return;
      const free = (from: [number, number], to: [number, number]) => balls.every((o) => o.gone || o === b || o === white || beside(o.x, o.y, ...from, ...to) > 2 * BALL + 0.001);
      if (!free([b.x, b.y], [px, py]) || !free([white.x, white.y], [gx, gy])) return;
      // The ball only gets that part of the speed that points its way.
      const power = Math.min(0.9, 0.2 + 0.17 * Math.sqrt(near + far / (cut * cut)));
      all.push({ ball: b.id, pocket, way: Math.atan2(gy - white.y, gx - white.x), power, hard: (far + 0.3) * (near + 0.5) / (cut * cut) * (side ? 1.4 : 1) });
    });
  }
  return all.sort((a, b) => a.hard - b.hard);
}

/**
 * Plays it on a copy of the table, a hair more to one side or the other, until the ball goes in and the white one does
 * not. Balls are not perfectly smooth, so they pull each other along a bit when they touch, and nobody can see that.
 */
export function tried(balls: readonly Ball[], chance: Chance): Chance {
  const white = balls.find((b) => b.id === 0)!;
  const target = balls.find((b) => b.id === chance.ball)!;
  // The further away it is, the less it takes to miss it.
  const hair = (0.045 * BALL) / Math.max(0.05, Math.hypot(target.x - white.x, target.y - white.y));
  let second: Chance | null = null;
  for (const harder of [1, 1.3])
    for (let i = 0; i < 25; i++) {
      const it = { ...chance, way: chance.way + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * hair, power: Math.min(1, chance.power * harder) };
      const copy = balls.map((b) => ({ ...b }));
      strike(copy.find((b) => b.id === 0)!, { ...it, side: 0, high: 0 });
      for (let n = 0; n < 15_000 && step(copy); n++);
      if (!copy.find((b) => b.id === chance.ball)!.gone) continue;
      if (!copy.find((b) => b.id === 0)!.gone) return it;
      second ??= it;
    }
  return second ?? chance;
}
