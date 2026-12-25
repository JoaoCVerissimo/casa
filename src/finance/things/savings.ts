import * as THREE from 'three';
import { Parts } from '../../casa/parts';
import { turned } from '../../casa/shapes';
import { Spring, type Gadget } from '../../casa/gadget';
import type { Skin } from '../../casa/skins';
import { made, probe } from '../stuff';

/** What was put in and what is there, at so many moments up to the end. */
export type SavingsNews = { stacks: readonly { paid: number; worth: number }[] };

export const STACKS = 8;
/** How many coins the highest one has. */
const MOST = 22;
const [ROUND, THICK, APART] = [0.0205, 0.0058, 0.0505];
/** Handled by many, so they shine less than what lies on the scales. */
const SILVER: Skin = { colour: '#fbfcfc', grain: 'mottled', depth: 0.05, gloss: 0.7, metal: true };
const GOLD: Skin = { colour: '#f8c04c', grain: 'mottled', depth: 0.05, gloss: 0.78, metal: true };
/** Before anybody has done a sum: a hundred a month at four percent, for forty years. */
const EXAMPLE = [[6, 7], [12, 15], [18, 24], [24, 36], [30, 51], [36, 69], [42, 91], [48, 118]].map(([paid, worth]) => ({ paid: paid!, worth: worth! }));

/** How many coins of silver there are in every stack, and how many of gold on top. */
export function coins(stacks: SavingsNews['stacks']): { silver: number; gold: number }[] {
  const top = Math.max(...stacks.map((s) => Math.max(s.paid, s.worth)), 1e-9);
  return stacks.map(({ paid, worth }) => {
    const all = Math.round((worth / top) * MOST);
    // What has been lost is not there any more, no matter who has put it in.
    const silver = Math.min(all, Math.round((paid / top) * MOST));
    return { silver, gold: all - silver };
  });
}

/** A stack of coins that can be of any height up to the highest. */
function stack(skin: THREE.Material, metal: Skin, seed: number): { mesh: THREE.Mesh; show(n: number): void } {
  const parts = new Parts();
  for (let i = 0; i < MOST; i++) {
    // Nobody stacks them perfectly.
    const [x, z] = [Math.sin(i * 2.4 + seed) * 0.0007, Math.cos(i * 1.7 + seed * 3) * 0.0007];
    parts.add(turned([[ROUND - 0.0012, 0], [ROUND, 0.0011], [ROUND, THICK - 0.0011], [ROUND - 0.0012, THICK], [ROUND - 0.0032, THICK - 0.0006], [0, THICK - 0.0006]], 22).translate(x, i * THICK, z), metal);
  }
  const mesh = parts.mesh(skin);
  const one = (mesh.geometry.index ?? mesh.geometry.attributes.position!).count / MOST;
  return { mesh, show: (n) => (mesh.geometry.setDrawRange(0, n * one), void (mesh.visible = n > 0)) };
}

/** A tray for coins: silver for what somebody has put in, and gold for what came on top. */
export function savings(): Gadget<SavingsNews> {
  const group = new THREE.Group();
  const skin = made({ lit: probe('savings') });
  const still = new Parts();
  const [wide, deep] = [STACKS * APART + 0.03, 0.082];
  for (const x of [-1, 1]) for (const z of [-1, 1]) still.add(turned([[0.011, 0], [0.013, 0.004], [0.008, 0.01]], 14).translate(x * (wide / 2 - 0.02), 0, z * (deep / 2 - 0.016)), 'brass');
  still.box([-wide / 2, 0.008, -deep / 2], [wide / 2, 0.02, deep / 2], 'walnut').box([-wide / 2 + 0.01, 0.02, -deep / 2 + 0.01], [wide / 2 - 0.01, 0.0215, deep / 2 - 0.01], 'green');
  for (const z of [-1, 1]) still.box([-wide / 2, 0.02, z * (deep / 2 - 0.005) - 0.005], [wide / 2, 0.029, z * (deep / 2 - 0.005) + 0.005], 'walnut');
  for (const x of [-1, 1]) still.box([x * (wide / 2 - 0.005) - 0.005, 0.02, -deep / 2], [x * (wide / 2 - 0.005) + 0.005, 0.029, deep / 2], 'walnut');
  still.box([-0.05, 0.0105, deep / 2], [0.05, 0.0175, deep / 2 + 0.0012], 'brass');
  group.add(still.mesh(skin));

  const all = Array.from({ length: STACKS }, (_, i) => {
    const place = new THREE.Group();
    place.position.set((i - (STACKS - 1) / 2) * APART, 0.0215, 0);
    const [silver, gold] = [stack(skin, SILVER, i), stack(skin, GOLD, i + 20)];
    place.add(silver.mesh, gold.mesh);
    group.add(place);
    return { silver, gold, coins: new Spring(30, 11), share: new Spring(30, 11) };
  });
  const set = () => {
    for (const { silver, gold, coins: n, share } of all) {
      const [height, low] = [Math.max(0, Math.round(n.at)), Math.max(0, Math.round(share.at))];
      silver.show(Math.min(low, height));
      gold.show(Math.max(0, height - low));
      gold.mesh.position.y = Math.min(low, height) * THICK;
    }
  };
  const pile = (stacks: SavingsNews['stacks'], now = false) => {
    coins(stacks).forEach(({ silver, gold }, i) => {
      const { coins: n, share } = all[i]!;
      [n.goal, share.goal] = [silver + gold, silver];
      if (now) [n.at, share.at] = [n.goal, share.goal];
    });
  };
  pile(EXAMPLE, true);
  set();

  return {
    group,
    look: { at: [0, 0.075, 0], wide: 0.5, high: 0.24, nod: 0.24 },
    hear: ({ stacks }) => pile(stacks),
    update(_, dt) {
      const moving = all.map(({ coins: n, share }) => [n.step(dt), share.step(dt)].some(Boolean)).some(Boolean);
      if (moving) set();
      return moving;
    },
  };
}
