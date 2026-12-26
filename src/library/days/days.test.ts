import * as THREE from 'three';
import { describe, expect, test, vi } from 'vitest';
import { DOOR, DOORS } from '../../casa/house';
import { lightAt } from '../../casa/light';
import { overlook } from '../../casa/pose';
import { Ground, type Spot } from '../animals/ground';
import { stand } from '../library';
import { ARMCHAIR, BEACON, CLOCK, GALLERY, HALL, NOTICE, plan, SET, SIGN, SPOT, TABLE } from '../plan';
import { DAYS, type DayId } from './calendar';
import { SETS } from './days';
import { Party } from './party';

// There is nothing to paint on in here.
vi.mock('../../casa/shell', async (real) => ({ ...(await real<object>()), lettering: () => new THREE.Texture() }));

const windows = { 'a wide window': [1440, 900], 'a phone': [390, 844] } as const;
async function party(id: DayId, [width, height]: readonly [number, number]): Promise<Party> {
  const it = new Party({ solid: (one) => one }, width < height, width < 600);
  (await SETS[id]()).set(it);
  it.light(lightAt({ height: -0.5, from: 0 }));
  it.group.updateMatrixWorld(true);
  return it;
}
/** Everything in it that is not just light or shadow. */
const solids = (it: Party) => it.group.children.filter((one): one is THREE.Mesh => one instanceof THREE.Mesh && !(one.material as THREE.Material).transparent);

/** What people come for: the middle of each thing, and half of how wide and high it is. Of the door behind the television, only the upper half shows. */
const things: Record<string, [x: number, y: number, z: number, wide: number, high: number]> = {
  ...Object.fromEntries(Object.entries(DOORS).map(([id, { x, y }]) => [id, id === 'games' ? [x, y + DOOR.high * 0.75, HALL.north, DOOR.wide / 2, DOOR.high / 4] : [x, y + DOOR.high / 2, HALL.north, DOOR.wide / 2, DOOR.high / 2]])),
  tv: [SET.x, SET.stand + SET.high / 2, SET.z + 0.3, SET.wide * 0.42, SET.high / 2],
  book: [SPOT.x, TABLE.top + 0.04, SPOT.z, 0.24, 0.02],
  rules: [NOTICE.x, NOTICE.y, NOTICE.z, 0.2, 0.25],
  sign: [0, SIGN.y, SIGN.z + 0.11, SIGN.half, SIGN.high / 2],
  clock: [0, CLOCK.y, HALL.north + GALLERY.deep + CLOCK.out, CLOCK.r, CLOCK.r],
  lantern: [BEACON.x, BEACON.y + 0.15, BEACON.z, BEACON.r, 0.1],
  shelf: [0, 1.4, HALL.north, 1.4, 0.6],
};

describe.each(DAYS)('$id', ({ id, takes }) => {
  describe.each(Object.entries(windows))('in %s', (_, size) => {
    const made = party(id, size);

    test('takes only the places that the calendar knows about', async () => {
      expect([...(await made).takes].sort()).toEqual([...takes].sort());
    });

    test('stays inside the library, and above the floor', async () => {
      const box = new THREE.Box3();
      for (const it of solids(await made)) box.union(new THREE.Box3().setFromObject(it));
      for (const v of [...box.min, ...box.max]) expect(Number.isFinite(v)).toBe(true);
      expect(box.min.x).toBeGreaterThan(HALL.west + 0.3);
      expect(box.max.x).toBeLessThan(HALL.east - 0.3);
      expect(box.min.z).toBeGreaterThan(HALL.north);
      expect(box.max.z).toBeLessThan(6);
      expect(box.min.y).toBeGreaterThan(-0.03);
      expect(box.max.y).toBeLessThan(HALL.top);
    });

    test('hides nothing that anybody comes for', async () => {
      const pose = overlook(stand, size[0], size[1], 0);
      const all = solids(await made);
      const ray = new THREE.Raycaster();
      const hidden: Record<string, number> = {};
      for (const [name, [x, y, z, wide, high]] of Object.entries(things)) {
        let many = 0;
        for (let i = 0; i < 49; i++) {
          const to = new THREE.Vector3(x + ((i % 7) / 3 - 1) * wide * 0.9, y + (Math.floor(i / 7) / 3 - 1) * high * 0.9, z);
          const way = to.clone().sub(pose.at);
          ray.set(pose.at, way.clone().normalize());
          ray.far = way.length() - 0.02;
          if (ray.intersectObjects(all, false).length) many++;
        }
        // Something thin may hang in front of it, like the railing does anyway.
        if (many > 49 * 0.2) hidden[name] = Math.round((many / 49) * 100);
      }
      expect(hidden).toEqual({});
    });

    test('is no trouble for the graphics card', async () => {
      const all = (await made).group.children as THREE.Mesh[];
      const triangles = all.reduce((sum, it) => sum + ((it.geometry.index ?? it.geometry.attributes.position!).count / 3) * (it instanceof THREE.InstancedMesh ? it.count : 1), 0);
      expect(all.length).toBeLessThan(30);
      expect(Math.round(triangles)).toBeLessThan(size[0] < 600 ? 130_000 : 230_000);
    });

    test('stands where there is room, and the cat finds its way around it', async () => {
      const { rounds } = await made;
      const floor = (more: typeof rounds) => new Ground(plan.boxes, { west: -7.5, east: 7.5, north: -8.5, south: 4.6 }, { rounds: more, gap: 0.24 });
      const empty = floor([]);
      for (const { at } of rounds) expect(empty.free(at), `${at}`).toBe(true);
      const full = floor(rounds);
      const armchair: Spot = [ARMCHAIR.x + 0.5, ARMCHAIR.z + 0.8];
      for (const from of [[-4.2, 2], [6.8, 2.5], [-3, -7.5], [4.5, 3.5]] as Spot[]) expect(full.way(from, armchair), `${from}`).not.toBeNull();
    });
  });
});
