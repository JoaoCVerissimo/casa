import * as THREE from 'three';
import { expect, test } from 'vitest';
import { fitted, seenAt, type Free, type Look } from './fit';

const table = (long: number, wide: number): THREE.Vector3[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector3((x! * long) / 2, 0.8, (z! * wide) / 2));

test('All of a table is in the free part of the window, in windows of any shape, and nobody stands above the ceiling.', () => {
  const looks: Look[] = [
    { points: table(2.6, 1.5), turn: 0, nod: 1, lens: 0.5 },
    { points: table(2.6, 1.5), turn: Math.PI / 2, nod: 1.1, lens: 0.5 },
    { points: table(0.5, 0.5), turn: 0, nod: 0.9, lens: 0.3 },
  ];
  const windows: [number, number, Free][] = [
    [1440, 900, { x: 20, y: 64, w: 772, h: 816 }],
    [2560, 1080, { x: 20, y: 64, w: 1892, h: 996 }],
    [390, 844, { x: 8, y: 70, w: 374, h: 440 }],
    [320, 568, { x: 8, y: 60, w: 304, h: 280 }],
    [844, 390, { x: 20, y: 50, w: 400, h: 330 }],
  ];
  for (const look of looks)
    for (const [width, height, free] of windows) {
      const pose = fitted(look, free, width, height, 3.8);
      expect(pose.at.y).toBeLessThan(3.8);
      const all = look.points.map((p) => seenAt(pose, p, width, height));
      for (const [x, y] of all) {
        expect(x).toBeGreaterThan(free.x - 1);
        expect(x).toBeLessThan(free.x + free.w + 1);
        expect(y).toBeGreaterThan(free.y - 1);
        expect(y).toBeLessThan(free.y + free.h + 1);
      }
      // And it is as large as it gets: it touches the edge one way or the other.
      const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
      expect(Math.max((Math.max(...xs) - Math.min(...xs)) / free.w, (Math.max(...ys) - Math.min(...ys)) / free.h)).toBeCloseTo(1, 2);
    }
});
