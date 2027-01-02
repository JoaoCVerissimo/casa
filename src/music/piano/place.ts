import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { from } from '../../casa/furniture.ts';
import { loudspeakers } from '../../casa/loud';
import { aim, facing } from '../../casa/pose';
import { Probe } from '../../casa/probe';
import type { Place } from '../../casa/room';
import { cushion, turned } from '../../casa/shapes';
import { pickUp, putDown } from '../desk';
import type { Music } from '../music';
import { EBONY, IVORY, KEYS, PIANO } from '../plan';
import { made, probe } from '../stuff';
import { hub } from './hub';
import { BLACK, black, HIGH, keyAt, LOW, placeOf } from './notes.ts';

/** How far somebody looks down on the keys, in radians. About the way one does who sits in front of them. */
const NOD = 0.62;
/** How wide a white key is, and how long. */
const WIDE = KEYS.wide / 52;
const LONG = KEYS.front - KEYS.back;
/** How far a key goes down, as an angle around its far end. */
const DEEP = 0.01 / LONG;
/** No lesson wants more keys than that at once. */
const COINS = 8;

/** The piano as a place to go to. Its keys are the only part of it that moves. */
export function piano(casa: Casa, { stage }: Music): Place {
  const root = casa.root.querySelector<HTMLElement>('[data-music="piano"]')!;
  const sheet = root.querySelector<HTMLElement>('.sheet')!;
  const at = from(PIANO);
  const turn = new THREE.Matrix4().makeRotationY(PIANO.turn).setPosition(...at(0, 0, 0));
  const lit = new Probe(probe('piano'));
  const all = Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i);

  const sort = (keys: number[], shape: THREE.BufferGeometry, skin: typeof IVORY) => {
    const mesh = new THREE.InstancedMesh(shape, made({ skin, lit }), keys.length);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    stage.scene.add(mesh);
    return { mesh, keys };
  };
  // Both are made so that they turn around their far end.
  const sorts = [
    sort(all.filter((k) => !black(k)), cushion(WIDE - 0.0011, 0.018, LONG, 0.0016, 2).translate(0, -0.009, LONG / 2), IVORY),
    sort(all.filter(black), cushion(WIDE * BLACK.wide, 0.02, LONG * BLACK.long, 0.003, 2).translate(0, 0.001, (LONG * BLACK.long) / 2), EBONY),
  ];
  // A small coin lies on the key that comes next.
  const coins = new THREE.InstancedMesh(turned([[0.0072, 0], [0.0076, 0.0006], [0.0072, 0.0014], [0, 0.0016]], 18), made({ skin: 'brass', lit }), COINS);
  coins.frustumCulled = false;
  coins.count = 0;
  stage.scene.add(coins);

  /** How far down each of them is, from 0 to 1. */
  const deep = new Float32Array(HIGH + 1);
  const m = new THREE.Matrix4();
  const set = (mesh: THREE.InstancedMesh, i: number, key: number) => {
    const { from, wide } = placeOf(key);
    m.makeRotationX(deep[key]! * DEEP).setPosition(KEYS.wide * -0.5 + (from + wide / 2) * WIDE, KEYS.top, KEYS.back);
    mesh.setMatrixAt(i, m.premultiply(turn));
  };
  for (const { mesh, keys } of sorts) keys.forEach((key, i) => set(mesh, i, key));
  let shown: readonly number[] = [];
  const lay = () => {
    coins.count = Math.min(COINS, hub.wanted.length);
    hub.wanted.slice(0, COINS).forEach((key, i) => {
      const { from, wide } = placeOf(key);
      const z = black(key) ? LONG * BLACK.long * 0.72 : LONG * 0.82;
      m.makeTranslation(KEYS.wide * -0.5 + (from + wide / 2) * WIDE, KEYS.top + (black(key) ? 0.011 : 0), KEYS.back + z);
      coins.setMatrixAt(i, m.premultiply(turn));
    });
    coins.instanceMatrix.needsUpdate = true;
    shown = hub.wanted;
  };

  /** All of the keys, for whoever draws only what has changed. */
  const box = new THREE.Box3();
  for (const x of [-1, 1]) for (const z of [KEYS.back - 0.01, KEYS.front + 0.01]) for (const y of [KEYS.top - 0.03, KEYS.top + 0.02]) box.expandByPoint(new THREE.Vector3(...at((x * KEYS.wide) / 2, y, z)));
  const handle = new THREE.Box3();
  for (const x of [-0.6, 0.6]) for (const z of [-0.8, 0.26]) for (const y of [0.6, 1.3]) handle.expandByPoint(new THREE.Vector3(...at(x, y, z)));
  hub.listen(() => casa.wake());

  let free = { w: casa.width, h: casa.height, top: 0, beside: true };
  const pose = (width: number, height: number) => {
    const { w, h, top, beside } = free;
    const scale = Math.min((w * 0.95) / 1.5, (h * 0.9) / 0.62);
    return facing(new THREE.Vector3(...at(0, KEYS.top, (KEYS.back + KEYS.front) / 2)), PIANO.turn, scale, 0.34, width, height, w / 2, top + h * (beside ? 0.64 : 0.72), NOD);
  };

  // Whoever wants to can play the keys in the room as well, with as many fingers as they have.
  const layer = root.querySelector<HTMLElement>('.touch')!;
  const camera = new THREE.PerspectiveCamera();
  const back = new THREE.Matrix4().copy(turn).invert();
  const way = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const under = (e: PointerEvent): { key: number; strength: number } | null => {
    const { width, height } = casa;
    aim(camera, pose(width, height), width / height);
    way.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2, 0.5).unproject(camera).sub(camera.position);
    spot.copy(camera.position).addScaledVector(way, (KEYS.top - camera.position.y) / way.y).applyMatrix4(back);
    const down = (spot.z - KEYS.back) / LONG;
    const key = down < -0.05 || down > 1.08 ? null : keyAt((spot.x + KEYS.wide / 2) / WIDE, Math.max(0, down));
    return key === null ? null : { key, strength: 0.45 + 0.4 * Math.min(1, Math.max(0, down)) };
  };
  const fingers = new Map<number, number>();
  layer.addEventListener('pointerdown', (e) => {
    const it = e.button ? null : under(e);
    if (!it) return;
    layer.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, it.key);
    hub.press(it.key, it.strength, 'hand', e.timeStamp);
  });
  layer.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (was === undefined) {
      if (e.pointerType === 'mouse') layer.style.cursor = under(e) ? 'pointer' : '';
      return;
    }
    const it = under(e);
    if (!it || it.key === was) return;
    hub.release(was);
    fingers.set(e.pointerId, it.key);
    hub.press(it.key, it.strength, 'hand', e.timeStamp);
  });
  for (const over of ['pointerup', 'pointercancel'] as const) layer.addEventListener(over, (e) => {
    const was = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (was !== undefined) hub.release(was);
  });

  return {
    id: 'music/piano',
    root,
    handle,
    resize() {
      const beside = !casa.stacked;
      const top = beside ? 0 : root.offsetTop;
      free = beside ? { w: casa.width - sheet.offsetWidth - 28, h: casa.height, top, beside } : { w: casa.width, h: Math.max(90, casa.height * 0.27 - top), top, beside };
    },
    pose,
    approach: () => {
      casa.spare(loudspeakers);
      void pickUp('piano');
    },
    leave: () => putDown('piano'),
    update(_, dt) {
      let moves = false;
      for (const { mesh, keys } of sorts) {
        let some = false;
        keys.forEach((key, i) => {
          const to = hub.down.has(key) ? 1 : 0;
          const was = deep[key]!;
          if (was === to) return;
          // Down is fast, and up a little slower: only a spring does that.
          const now = casa.still ? to : was + (to - was) * (1 - Math.exp(-dt * (to ? 60 : 26)));
          deep[key] = Math.abs(now - to) < 0.01 ? to : now;
          set(mesh, i, key);
          some = true;
        });
        if (some) mesh.instanceMatrix.needsUpdate = true;
        moves ||= some;
      }
      if (shown !== hub.wanted) {
        lay();
        moves = true;
      }
      return moves ? box : false;
    },
  };
}
