import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { opening } from './opening';
import { MOVES, plan, VAULT } from './plan';

const STEPS = Array.from({ length: 41 }, (_, i) => i / 40);

describe('the door of the vault', () => {
  it('turns its wheel first, pulls in the bars, and only then swings open', () => {
    expect(opening(0)).toEqual({ wheel: 0, bars: 1, door: 0 });
    expect(opening(1)).toEqual({ wheel: 1, bars: 1, door: 1 });
    for (const t of STEPS) {
      const { wheel, bars, door } = opening(t);
      // As long as it is in its frame, no bar may move sideways through the steel.
      if (door > 0 && door < 0.3) expect(bars, `at ${t}`).toBe(0);
      if (bars < 1 && !door) expect(wheel, `at ${t}`).toBeGreaterThan(0);
    }
  });

  it('never goes back on its way', () => {
    for (const name of ['wheel', 'door'] as const) STEPS.slice(1).forEach((t, i) => expect(opening(t)[name], `${name} at ${t}`).toBeGreaterThanOrEqual(opening(STEPS[i]!)[name]));
  });

  it('swings past everything in the room', () => {
    const [hx, , hz] = VAULT.hinge;
    // One corner for every centimetre is enough.
    const corners = new Map<string, THREE.Vector3>();
    for (const { shape, tag } of plan.pieces) {
      const p = shape.attributes.position!;
      if (tag === MOVES.door || tag === MOVES.wheel) for (let i = 0; i < p.count; i++) corners.set([p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(), new THREE.Vector3().fromBufferAttribute(p, i));
    }
    const points = [...corners.values()];
    expect(points.length).toBeGreaterThan(1000);
    // What only stands for the door itself does not count, and neither does what the door has a hole in.
    const others = plan.boxes.filter((b) => b.at[0] < VAULT.x + 2.5 && b.at[2] < -17 && b.tag !== MOVES.door);
    const into = new Set<string>();
    for (const t of STEPS) {
      const a = -VAULT.open * opening(t).door;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      for (const { x, y, z } of points) {
        const at = [hx + (x - hx) * c + (z - hz) * s, y, hz - (x - hx) * s + (z - hz) * c] as const;
        for (const b of others) {
          const [dx, dz] = [at[0] - b.at[0], at[2] - b.at[2]];
          const [u, w] = [dx * Math.cos(b.turn) - dz * Math.sin(b.turn), dx * Math.sin(b.turn) + dz * Math.cos(b.turn)];
          if (Math.abs(u) < b.size[0] / 2 - 0.004 && Math.abs(y - b.at[1]) < b.size[1] / 2 - 0.004 && Math.abs(w) < b.size[2] / 2 - 0.004 && !(b.tag && plan.holes[b.tag]?.([at[0], at[1], at[2]])))
            into.add(`${b.tag ?? b.skin.colour} at ${b.at.map((v) => v.toFixed(2)).join(', ')}, when ${t}`);
        }
      }
    }
    expect([...into].slice(0, 6)).toEqual([]);
  });
});
