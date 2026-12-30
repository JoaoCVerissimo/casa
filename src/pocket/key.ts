import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { ease, Run, Spring, type Gadget } from '../casa/gadget';
import { Parts } from '../casa/parts';
import type { Place } from '../casa/room';
import { ball, bent, ring, sawn, turned } from '../casa/shapes';
import type { Stage } from '../casa/stage';
import { toolPlace } from '../casa/tool';
import { KEY } from '../library/plan';
import { made, probe } from '../library/stuff';
import { listen, pickUp, putDown, type KeyNews } from './desk';

/** Where the key hangs: how high above the table, and how far next to the post. */
const [HOOK, OUT] = [0.292, 0.06];
/** How long it takes to put it into a pocket, in seconds. */
const POCKET = 1.1;

function stand(gone: boolean): Gadget<KeyNews> {
  const group = new THREE.Group();
  const skin = made({ lit: probe('lamp') });
  const post = new Parts()
    .add(turned([[0.001, 0], [0.07, 0], [0.073, 0.004], [0.071, 0.01], [0.06, 0.014], [0.057, 0.02], [0.03, 0.025], [0.017, 0.032], [0, 0.032]], 40), 'walnut')
    .add(turned([[0.0125, 0.031], [0.0135, 0.036], [0.007, 0.042], [0.0055, 0.06], [0.0052, 0.15], [0.0085, 0.156], [0.0095, 0.162], [0.0085, 0.168], [0.005, 0.174], [0.0046, 0.29]], 20), 'brass')
    // It goes up, over, and ends in a hook that nothing slips off.
    .add(bent([[0, 0.288, 0], [0, 0.32, 0], [0.01, 0.337, 0], [0.032, 0.342, -0.002], [OUT - 0.008, 0.332, -0.007], [OUT, 0.312, -0.011], [OUT, HOOK - 0.002, -0.008], [OUT, HOOK - 0.0078, 0.001], [OUT, HOOK - 0.002, 0.01], [OUT, HOOK + 0.007, 0.014]], 0.0043, 56, 10), 'brass')
    .add(ball(0.0062, 14, 10).translate(OUT, HOOK + 0.01, 0.0145), 'brass')
    .mesh(skin);

  // Hung up by its bow. What is worn on a key is where people hold it, so that is the brightest part.
  const [r, thick] = [0.0285, 0.0046];
  const key = new Parts();
  key.add(ring(r, thick, 44, 10).translate(0, -r + thick, 0), 'brass');
  for (const a of [0, 1, 2]) {
    const t = (a / 3) * Math.PI * 2 - Math.PI / 2;
    key.add(ring(0.0088, 0.0026, 24, 8).translate(Math.cos(t) * 0.0148, -r + thick + Math.sin(t) * 0.0148, 0), 'brass');
  }
  const foot = -2 * r + thick;
  key.add(turned([[0, 0], [0.0075, 0], [0.0115, -0.005], [0.0075, -0.01], [0.0062, -0.013], [0.0098, -0.018], [0.0062, -0.023], [0.0058, -0.03], [0.0056, -0.112], [0.008, -0.116], [0.008, -0.121], [0.0056, -0.125], [0.0056, -0.158], [0.004, -0.163], [0, -0.164]].map(([a, b]): [number, number] => [a!, b! + foot]).reverse(), 20), 'brass');
  // The part that does the work, with the notches somebody has filed into it.
  key.add(sawn([[0.003, 0], [0.035, 0], [0.035, 0.0075], [0.027, 0.0075], [0.027, 0.0125], [0.035, 0.0125], [0.035, 0.021], [0.016, 0.021], [0.016, 0.0245], [0.035, 0.0245], [0.035, 0.032], [0.003, 0.032]], 0.0058, 0.0008).translate(0, foot - 0.158, 0), 'brass');
  const hanging = key.mesh(skin);
  const hook = new THREE.Group();
  hook.position.set(OUT, HOOK, 0);
  hook.add(hanging);
  group.add(post, hook);

  const swing = new Spring(58, 1.5);
  /** It turns while the house gets packed, twice around for all of it. */
  const turn = new Spring(30, 9);
  const trip = new Run(POCKET);
  let there = !gone;
  hook.visible = there;

  return {
    group,
    look: { at: [0.022, 0.166, 0], wide: 0.3, high: 0.42, nod: 0.2 },
    reach(on) {
      if (on && there) swing.speed += 1.5;
    },
    hear({ share, gone }) {
      if (share !== null) turn.goal = share * Math.PI * 4;
      else if (gone !== !there) {
        there = !gone;
        trip.start();
        // Twice around is where it began, and nobody has to see it turn back.
        turn.at = turn.goal = 0;
        if (there) swing.speed += 2.2;
      }
    },
    update(_, dt) {
      const goes = trip.step(dt);
      const moves = [swing.step(dt), turn.step(dt)].some(Boolean) || goes;
      // Off the hook, towards whoever takes it, and out of sight. Or the same the other way round.
      const away = there ? 1 - ease(trip.at) : ease(trip.at);
      const far = trip.on ? away : Number(!there);
      hook.visible = far < 1;
      hook.position.set(OUT, HOOK + 0.05 * Math.sin(far * Math.PI) - 0.1 * far * far, 0.26 * far);
      hook.scale.setScalar(Math.max(0.001, 1 - far ** 3));
      hook.rotation.set(0.5 * far, turn.at, swing.at);
      return moves;
    },
  };
}

/** The key to the house, on a stand on the table. */
export const key = (casa: Casa, stage: Stage): Place =>
  toolPlace<KeyNews>(casa, stage, {
    id: 'key',
    root: casa.root.querySelector<HTMLElement>('[data-key]')!,
    spot: { at: [KEY.x, KEY.y, KEY.z], turn: KEY.turn, size: [0.2, 0.36, 0.2] },
    // Whoever has a keeper has the key.
    gadget: stand(!!navigator.serviceWorker?.controller),
    listen: (hear) => listen('key', hear),
    pickUp: () => void pickUp('key'),
    putDown: () => putDown('key'),
  });
