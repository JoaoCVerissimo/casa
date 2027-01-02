import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { aim, facing } from '../casa/pose';
import type { Place } from '../casa/room';
import { namesOf } from './book/names';
import { listen, pickUp, putDown } from './desk';
import { CASE, FRONT, onPress, onRadio, PRESS, RADIO, ROOM } from './plan';
import type { Reading } from './reading';
import { tuning } from './radio/tuning';
import { shelf } from './shelf';
import { table } from './table';
import { teller } from './tell/teller';
import type { Volume } from './volume';

/** The bookcase, the radio and the press, as places to go to. */

/** What a sheet leaves free of the window. */
interface Free {
  w: number;
  h: number;
  beside: boolean;
}
const freeOf = (casa: Casa, sheet: HTMLElement): Free => {
  const beside = !casa.stacked;
  return beside ? { w: casa.width - sheet.offsetWidth - 28, h: casa.height, beside } : { w: casa.width, h: casa.height * 0.42, beside };
};

/** Finds out what is below the pointer, as a ray into the room. */
function pointer(casa: Casa, pose: Place['pose']): (e: MouseEvent) => THREE.Ray {
  const camera = new THREE.PerspectiveCamera();
  const ray = new THREE.Ray();
  return (e) => {
    const { width, height } = casa;
    aim(camera, pose(width, height), width / height);
    ray.origin.copy(camera.position);
    ray.direction.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    return ray;
  };
}

/* The bookcase ------------------------------------------------------------------------------------ */

/** The lowest of the shelves with books that can be read, and how high the highest ones reach. */
const [LOW, HIGH] = [CASE.shelves[2] - 0.05, CASE.top - 0.02];
/** The radio stands further back than this, in metres. Nobody would see the books through it. */
const NEAR = 2.35;

export function bookcase(casa: Casa, { shown }: Reading): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-reading="books"]')!;
  const sheet = root.querySelector<HTMLElement>('.sheet')!;
  const layer = root.querySelector<HTMLElement>('.touch')!;
  const middle = new THREE.Vector3((CASE.west + CASE.east) / 2, (LOW + HIGH) / 2, ROOM.north + CASE.deep - 0.09);
  let free: Free = { w: casa.width, h: casa.height, beside: true };
  const pose = (width: number, height: number) => {
    const scale = Math.min((free.w * 0.93) / (CASE.east - CASE.west), (free.h * 0.86) / (HIGH - LOW));
    const lens = Math.max(0.34, height / 2 / scale / NEAR);
    return { ...facing(middle, 0, scale, lens, width, height, free.w / 2 + (free.beside ? 6 : 0), free.h * (free.beside ? 0.47 : 0.55)), exposure: 1.15 };
  };
  const at = pointer(casa, pose);

  /** The one below the pointer, and the one the sheet talks about. */
  let [over, chosen] = ['', ''];
  const put = () => {
    shown.fill(shelf.items.map((it) => it.look), table.id);
    casa.next();
  };
  shelf.listen(put);
  table.listen(put);
  put();
  listen('books', (news) => {
    chosen = news.chosen;
    casa.next();
    return true;
  });
  const point = (id: string) => {
    if (id === over) return;
    over = id;
    layer.style.cursor = id ? 'pointer' : '';
    casa.next();
  };
  layer.addEventListener('pointermove', (e) => point(e.pointerType === 'mouse' ? (shown.hit(at(e)) ?? '') : ''));
  layer.addEventListener('pointerleave', () => point(''));
  layer.addEventListener('click', (e) => {
    const id = shown.hit(at(e));
    // The sheet looks at the address, and it may not even be there yet.
    if (id) location.replace(`#${id}`);
  });

  return {
    id: 'reading/books',
    root,
    handle: new THREE.Box3(new THREE.Vector3(CASE.west, CASE.shelves[1], ROOM.north), new THREE.Vector3(CASE.east, CASE.top, ROOM.north + CASE.deep + 0.03)),
    pose,
    resize: () => void (free = freeOf(casa, sheet)),
    approach: () => void pickUp('books'),
    leave() {
      point('');
      putDown('books');
    },
    update(_, dt) {
      shown.over = casa.here === 'reading/books' ? over || chosen : null;
      return shown.update(casa.still ? 1 : dt);
    },
  };
}

/* The radio --------------------------------------------------------------------------------------- */

/** How many pictures a second are enough for an eye that listens. */
const RATE = 24;
/** How far a hand moves until a knob has gone all the way round, in pixels. */
const ROUND = 260;
/** A hand that has moved less than this has only touched it. */
const SLIP = 5;

export function radio(casa: Casa, { radio: it }: Reading): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-reading="radio"]')!;
  const sheet = root.querySelector<HTMLElement>('.sheet')!;
  const layer = root.querySelector<HTMLElement>('.touch')!;
  const middle = new THREE.Vector3(...onRadio(0, RADIO.high / 2, 0));
  const across = new THREE.Vector3(Math.cos(RADIO.turn), 0, -Math.sin(RADIO.turn));
  const front = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(Math.sin(RADIO.turn), 0, Math.cos(RADIO.turn)), new THREE.Vector3(...onRadio(0, 0, 0.0125)));
  const foot = new THREE.Vector3(...onRadio(0, 0, 0.0125));
  const box = new THREE.Box3().setFromPoints([-1, 1].flatMap((s) => [0, 1].flatMap((up) => [-RADIO.deep, 0.05].map((out) => new THREE.Vector3(...onRadio(s * (RADIO.wide / 2 + 0.03), up * (RADIO.high + 0.02), out))))));
  let free: Free = { w: casa.width, h: casa.height, beside: true };
  const pose = (width: number, height: number) => {
    const scale = Math.min((free.w * 0.9) / 0.56, (free.h * (free.beside ? 0.7 : 0.86)) / RADIO.high);
    const it = facing(middle, RADIO.turn, scale, 0.32, width, height, free.w / 2 + (free.beside ? 6 : 0), free.h * (free.beside ? 0.49 : 0.56), 0.07);
    return { ...it, exposure: 1.2 };
  };
  const ray = pointer(casa, pose);
  const spot = new THREE.Vector3();
  /** Where on the front of it the pointer is: to the right of its middle, and up from its foot. */
  const at = (e: MouseEvent): [x: number, y: number] | null => (ray(e).intersectPlane(front, spot) ? [spot.sub(foot).dot(across), spot.y] : null);

  /* What it shows ---------------------------------------------------------------------------- */

  let tuned: Volume | null = null;
  let said = -9;
  const all = () => teller.volume?.at.at(-1) ?? 1;
  const set = () => {
    const { volume } = teller;
    if (volume !== tuned) {
      tuned = volume;
      it.tune(volume?.title ?? '', volume ? namesOf(volume).map(({ name }, i) => ({ name, at: volume.at[i]! / all() })) : []);
    }
    it.on = teller.on;
    it.loud = teller.loud;
    it.at = volume ? (tuning.letter ?? teller.letter) / all() : 0;
    it.touch();
    casa.next();
  };
  teller.listen((news) => {
    if (news === 'word') said = performance.now() / 1000;
    // Only what has moved needs another look, and a word moves nothing but the eye.
    if (news !== 'word') set();
  });
  tuning.listen(set);
  set();

  /* Hands ------------------------------------------------------------------------------------- */

  let hold: { part: ReturnType<typeof it.part>; x: number; y: number; from: number; moved: boolean } | null = null;
  const tell = (e: PointerEvent) => {
    if (!hold) return;
    const gone = e.clientX - hold.x - (e.clientY - hold.y);
    if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > SLIP) hold.moved = true;
    if (hold.part === 'dial') {
      const p = at(e);
      if (p) tuning.to(it.along(p[0]) * all());
    } else if (!hold.moved) return;
    else if (hold.part === 'loud') teller.loud = hold.from + gone / ROUND;
    else if (hold.part === 'tune') tuning.to(Math.min(all() - 1, Math.max(0, hold.from + (gone / ROUND) * all() * 0.25)));
  };
  layer.addEventListener('pointerdown', (e) => {
    const p = e.button ? null : at(e);
    if (!p || Math.abs(p[0]) > FRONT.half + 0.02 || p[1] < 0 || p[1] > RADIO.high) return;
    const part = it.part(...p);
    hold = { part, x: e.clientX, y: e.clientY, from: part === 'loud' ? teller.loud : teller.letter, moved: false };
    layer.setPointerCapture(e.pointerId);
    if (part) tell(e);
  });
  layer.addEventListener('pointermove', (e) => {
    if (hold) return tell(e);
    if (e.pointerType !== 'mouse') return;
    const p = at(e);
    const inside = p && Math.abs(p[0]) < FRONT.half && p[1] > 0 && p[1] < RADIO.high;
    const part = inside ? it.part(...p) : null;
    layer.style.cursor = !inside ? '' : part === 'dial' ? 'ew-resize' : part ? 'grab' : 'pointer';
  });
  const up = (e: PointerEvent) => {
    if (!hold) return;
    const { part, moved } = hold;
    hold = null;
    const to = tuning.letter;
    if (e.type === 'pointerup') {
      if (to !== null && (part === 'dial' || moved)) teller.point(Math.round(to));
      // The left knob is also the switch, as it always was. And so is everything that is not a knob.
      else if (!moved && part !== 'tune') teller.toggle();
    }
    tuning.to(null);
  };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);

  let last = 0;
  return {
    id: 'reading/radio',
    root,
    handle: new THREE.Box3().setFromPoints([-1, 1].flatMap((s) => [0, RADIO.high].map((y) => new THREE.Vector3(...onRadio(s * RADIO.wide * 0.5, y, 0))))),
    middle: () => middle,
    pose,
    resize: () => void (free = freeOf(casa, sheet)),
    approach: () => void pickUp('radio'),
    leave: () => putDown('radio'),
    update(seconds, dt) {
      const since = seconds - last;
      if (teller.on && !hold && since < 1 / RATE) return 1 / RATE - since;
      last = seconds;
      if (teller.on && !teller.waiting) {
        // Every word pushes the eye open. If nobody knows when they come, it goes by what talking looks like.
        const now = performance.now() / 1000;
        const word = Math.exp(-Math.max(0, now - said) * 4.2);
        const murmur = Math.max(0, Math.sin(now * 7.1) * Math.sin(now * 3.7 + 1) + 0.35 * Math.sin(now * 13.3)) * (Math.sin(now * 0.83) > -0.86 ? 1 : 0.1);
        it.voice = casa.still ? 0.5 : now - said < 3 ? 0.12 + 0.88 * word : 0.2 + 0.7 * murmur;
      } else it.voice = 0;
      return it.update(teller.on ? Math.min(0.1, since) : dt, casa.still) ? box : teller.on ? 1 / RATE : false;
    },
  };
}

/* The press --------------------------------------------------------------------------------------- */

export function bindery(casa: Casa, { press }: Reading): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-reading="bindery"]')!;
  const sheet = root.querySelector<HTMLElement>('.sheet')!;
  // With its wheel, it is a good bit higher than its frame.
  const high = PRESS.high + 0.09;
  const middle = new THREE.Vector3(...onPress(0, high / 2, 0));
  const box = new THREE.Box3().setFromPoints([-1, 1].flatMap((s) => [0, 1].flatMap((up) => [-1, 1].map((out) => new THREE.Vector3(...onPress(s * (PRESS.wide / 2 + 0.01), up * high, out * (PRESS.deep / 2 + 0.01)))))));
  let free: Free = { w: casa.width, h: casa.height, beside: true };
  listen('bindery', ({ share, cloth }) => {
    if (share !== undefined) press.press(share);
    if (cloth) press.dress(cloth);
    casa.next();
    return true;
  });
  return {
    id: 'reading/bindery',
    root,
    handle: box,
    middle: () => middle,
    pose(width, height) {
      const scale = Math.min((free.w * 0.62) / PRESS.wide, (free.h * (free.beside ? 0.56 : 0.8)) / high);
      return { ...facing(middle, PRESS.turn, scale, 0.34, width, height, free.w / 2 + (free.beside ? 6 : 0), free.h * (free.beside ? 0.5 : 0.56), 0.2), exposure: 1.25 };
    },
    resize: () => void (free = freeOf(casa, sheet)),
    approach: () => void pickUp('bindery'),
    leave: () => putDown('bindery'),
    update: (_, dt) => (press.update(Math.min(0.1, dt), casa.still) ? box : false),
  };
}
