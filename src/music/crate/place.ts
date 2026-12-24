import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { from } from '../../casa/furniture';
import { facing } from '../../casa/pose';
import type { Place } from '../../casa/room';
import { pickUp, putDown } from '../desk';
import type { Music } from '../music';
import { smallOf } from '../player/covers';
import { CRATE, CRATES, SHOWN, X } from '../plan';
import { ALBUMS } from '../records';
import { Crate } from './crate';
import { dig } from './dig';
import { stack } from './stack';

/** How far somebody looks down into the crate, in radians. */
const NOD = 0.6;
/** Covers on the wall go close to the window first, and outwards from there. The two right next to it are half behind a pillar, so they come last. */
const OUTWARDS = (() => {
  const away = (i: number) => Math.abs(SHOWN[i]!.at[0] - X);
  const all = SHOWN.map((_, i) => i).sort((a, b) => away(a) - away(b));
  return [...all.slice(2), ...all.slice(0, 2)];
})();

/** The crate of records as a place to go to. */
export function records(casa: Casa, { stage, sleeves }: Music): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-music="records"]')!;
  const sheet = root.querySelector<HTMLElement>('.sheet')!;
  const crate = new Crate(stage.scene, casa.small, () => casa.wake());
  const at = from(CRATES);
  const middle = new THREE.Vector3(...at(0, CRATES.top + 0.225, 0));

  /** What the sheet leaves free. It only changes with the window. */
  let free = { w: casa.width, h: casa.height, beside: true };
  const pose = (width: number, height: number) => {
    const { w, h, beside } = free;
    // Next to a sheet there is room for all of the crate. On a phone the cover counts.
    const scale = Math.min((w * 0.94) / (beside ? 0.54 : 0.42), (h * 0.94) / (beside ? 0.64 : 0.5));
    return facing(beside ? middle : middle.clone().setY(middle.y + 0.045), CRATES.turn, scale, 0.3, width, height, w / 2, h * (beside ? 0.5 : 0.56), NOD);
  };
  const rested = dig(casa, root.querySelector<HTMLElement>('.touch')!, crate, pose);
  stack.take = () => crate.take();

  /** Somebody is about to touch it. */
  let reached = false;
  let moving = false;
  const [low, high] = [at(-CRATE.apart * 1.6, 0.3, 0), at(CRATE.apart * 1.6, CRATES.top + 0.34, 0)];
  return {
    id: 'music/records',
    root,
    handle: new THREE.Box3().setFromPoints([new THREE.Vector3(...low), new THREE.Vector3(...high)]),
    middle: () => middle,
    pose,
    resize() {
      const beside = !casa.stacked;
      free = beside ? { w: casa.width - sheet.offsetWidth - 28, h: casa.height, beside } : { w: casa.width, h: casa.height * 0.42, beside };
    },
    /** The first few are also on the wall. */
    ready: async () => {
      const all = ALBUMS.slice(0, SHOWN.length).map((album, i) => smallOf(album).then((picture) => {
        sleeves.show(OUTWARDS[i]!, picture);
        casa.wake();
      }, () => undefined));
      // Nobody waits for them for long.
      await Promise.race([Promise.all(all), new Promise((done) => setTimeout(done, 900))]);
    },
    reach: (on) => {
      reached = on;
      casa.wake();
    },
    approach: () => {
      crate.look();
      void pickUp('records');
      // Whoever comes from the player has seen that one.
      if (stack.out(stack.at)) stack.go(stack.at + (stack.at < ALBUMS.length - 1 ? 1 : -1));
    },
    leave: () => putDown('records'),
    update(_, dt, share) {
      const here = casa.here === 'music/records';
      crate.up = here && share > 0.5 ? 1 : reached ? 0.2 : 0;
      if (casa.still) {
        if (!crate.update(0)) return false;
        crate.finish();
        return true;
      }
      const before = moving;
      moving = crate.update(dt);
      if (before && !moving && here) rested();
      if (!moving && !before) return false;
      if (stage.sunny(middle, 0.6)) stage.stir(false);
      return crate.flying || crate.box;
    },
  };
}
