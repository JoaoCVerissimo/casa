import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DOOR, DOORS } from '../casa/house';
import type { Vec } from '../casa/plan';
import { aim, overlook } from '../casa/pose';
import { outline } from '../casa/rect';
import { skinOf } from '../casa/skins';
import { stand } from './library';
import { CATALOGUE, DRAWER, HALL, LAMPS, plan } from './plan';

const around = (at: Vec, [w, h, d]: Vec) => new Box3().setFromCenterAndSize(new Vector3(...at), new Vector3(w, h, d));
const cabinet = around([CATALOGUE.x, (CATALOGUE.low + CATALOGUE.top) / 2, CATALOGUE.z], [CATALOGUE.wide + 0.06, CATALOGUE.top - CATALOGUE.low, CATALOGUE.deep + 0.06]);
/** What belongs to it: everything that the plan has inside of where it stands. */
const own = plan.boxes.filter(({ at, size }) => cabinet.clone().expandByScalar(0.03).containsBox(around(at, size)));

describe('the card catalogue', () => {
  it('has thirty drawers, and one of them is not in the plan, because it moves', () => {
    const fronts = own.filter((b) => b.skin === skinOf('oak'));
    expect(fronts).toHaveLength(29);
    for (const { at, size } of fronts) expect(Math.abs(at[0] - DRAWER.at[0]) < size[0] && Math.abs(at[1] - DRAWER.at[1]) < size[1], `${at}`).toBe(false);
    // It is as large as the others, and shuts as far as they do.
    for (const { size, at } of fronts) {
      expect(size[0]).toBeCloseTo(DRAWER.wide, 9);
      expect(size[1]).toBeCloseTo(DRAWER.high, 9);
      expect(at[2] - size[2] / 2).toBeCloseTo(DRAWER.at[2], 9);
    }
    // Every drawer says what is in it.
    expect(own.filter((b) => b.skin === skinOf('paper'))).toHaveLength(29);
  });

  it('stands in front of the shelves, and in nobody else', () => {
    expect(cabinet.min.z).toBeGreaterThan(HALL.north + 0.4);
    const others = plan.boxes.filter((b) => !own.includes(b) && b.tag !== 'floor' && around(b.at, b.size).intersectsBox(cabinet));
    expect(others.map(({ tag, at, size }) => `${tag} ${size} at ${at}`)).toEqual([]);
  });

  for (const [name, width, height] of [['wide window', 1440, 900], ['tablet', 768, 1024], ['phone', 390, 844], ['small phone', 320, 568], ['phone on its side', 844, 390]] as const) {
    it(`leaves the doors next to it alone, and can be seen on a ${name}`, () => {
      const camera = new PerspectiveCamera();
      // Wherever somebody has turned their head to.
      for (const turn of [-0.32, 0, 0.32]) {
        aim(camera, overlook(stand, width, height, 0, turn), width / height);
        const seen = (box: Box3) => outline(box, camera, width, height, 0)!;
        const it = seen(cabinet);
        expect(it.x).toBeGreaterThan(0);
        expect(it.x + it.w).toBeLessThan(width);
        expect(it.y + it.h).toBeLessThan(height);
        for (const id of ['study', 'gym'] as const) {
          const { x } = DOORS[id];
          const door = seen(new Box3(new Vector3(x - DOOR.wide / 2, 0, HALL.north), new Vector3(x + DOOR.wide / 2, DOOR.high, HALL.north)));
          expect(door.x + door.w < it.x || door.x > it.x + it.w, id).toBe(true);
        }
        // The lamps on the table are in front of it, but they do not reach as high as the drawer.
        const drawer = seen(around(DRAWER.at, [DRAWER.wide, DRAWER.high, 0]));
        for (const { x, y, z } of LAMPS) {
          const lamp = seen(around([x, y + 0.2, z], [0.4, 0.4, 0.3]));
          expect(lamp.x + lamp.w < drawer.x || lamp.x > drawer.x + drawer.w || lamp.y > drawer.y + drawer.h).toBe(true);
        }
      }
    });
  }
});
