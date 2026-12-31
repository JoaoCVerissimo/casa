import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { Probe } from '../../casa/probe';
import { facing } from '../../casa/pose';
import { loudspeakers } from '../../casa/loud';
import type { Place } from '../../casa/room';
import { pickUp, putDown } from '../desk';
import type { Music } from '../music';
import { AMP, DECK, EASEL, PLAYER, SLEEVE } from '../plan';
import { probe } from '../stuff';
import { Amp } from './amp';
import { deck } from './deck';
import { hands } from './hands';
import { label } from './label';
import { Turntable } from './turntable';

/** How far somebody looks down on it, in radians. Enough to see the record, and what is on the front of the amplifier too. */
const NOD = 0.74;

/** The record player as a place to go to. */
export function player(casa: Casa, { stage }: Music): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-music="player"]')!;
  const sheet = root.querySelector<HTMLElement>('.sheet')!;
  const table = new Turntable(stage.scene, new Probe(probe('player')), new Probe(probe('easel')), () => casa.wake());
  const amp = new Amp(stage.scene, new Probe(probe('amp')));
  /** Everything on it that can move. While a record is being changed, that is a lot more. */
  const all = new THREE.Box3(new THREE.Vector3(PLAYER.x - PLAYER.wide / 2, PLAYER.y, AMP.z - 0.02), new THREE.Vector3(PLAYER.x + PLAYER.wide / 2, AMP.y + AMP.high, PLAYER.z + PLAYER.deep / 2));
  const flying = new THREE.Box3(new THREE.Vector3(EASEL.x - 0.19, PLAYER.y, AMP.z - 0.02), all.max.clone().add(new THREE.Vector3(0, 0.55, 0)));
  deck.listen(() => casa.wake());
  // The console can put a record on as well, and so can the tests.
  Object.assign(window, { deck });

  /** When it was drawn last, in seconds. */
  let before = 0;
  /** What the sheet leaves free. It only changes with the window. */
  let free = { w: casa.width, h: casa.height, top: 0, beside: true };

  const pose = (width: number, height: number) => {
    const { w, h, top, beside } = free;
    // Next to a sheet there is room for the sleeve as well. On a phone the player takes all of it.
    const left = beside ? EASEL.x - SLEEVE / 2 - 0.035 : PLAYER.x - PLAYER.wide / 2;
    const right = PLAYER.x + PLAYER.wide / 2;
    const wide = right - left;
    const high = PLAYER.deep * Math.sin(NOD) + (AMP.y + AMP.high - DECK) * Math.cos(NOD) + 0.03;
    const scale = Math.min((w * 0.91) / wide, (h * (beside ? 0.7 : 0.86)) / high);
    const middle = new THREE.Vector3((left + right) / 2, DECK + 0.03, PLAYER.z - 0.02);
    return facing(middle, 0, scale, 0.3, width, height, w / 2, top + h * (beside ? 0.56 : 0.6), NOD);
  };
  hands(casa, root.querySelector<HTMLElement>('.touch')!, deck, table, pose);
  label(casa, deck, root.dataset.player!);
  casa.walks.push((to, long) => deck.far(to.split('/')[0]!, long));
  // Nobody comes here for the silence.
  casa.spare(loudspeakers);
  deck.far(casa.here.split('/')[0]!, 0);

  return {
    id: 'music/player',
    root,
    handle: new THREE.Box3(new THREE.Vector3(PLAYER.x - PLAYER.wide / 2, PLAYER.y, AMP.z), new THREE.Vector3(PLAYER.x + PLAYER.wide / 2, AMP.y + AMP.high, PLAYER.z + PLAYER.deep / 2)),
    resize() {
      const beside = !casa.stacked;
      // On a phone, whatever stands behind the way back cannot be touched. So it only begins below that.
      const top = beside ? 0 : root.offsetTop;
      free = beside ? { w: casa.width - sheet.offsetWidth - 28, h: casa.height, top, beside } : { w: casa.width, h: casa.height * 0.5 - top, top, beside };
    },
    pose,
    approach: () => {
      deck.prepare();
      void pickUp('player');
    },
    leave: () => putDown('player'),
    update(seconds, _, share) {
      const dt = Math.min(0.05, seconds - before);
      // A record can go round for an hour. From further away, or while nobody does anything, every other picture is enough.
      const rests = deck.busy && !deck.change && deck.state.to === null && (casa.quiet > 20 || (share < 0.5 && casa.quiet > 2)) && !casa.flying;
      if (rests && dt < 0.026) return 0.012;
      before = seconds;
      table.set(deck, seconds, dt, share);
      const moves = amp.set(deck, dt, 0.5);
      if (deck.change) return flying;
      return deck.busy || moves ? all : false;
    },
  };
}
