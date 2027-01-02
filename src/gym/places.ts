import * as THREE from 'three';
import type { Casa } from '../casa/casa';
import { facing } from '../casa/pose';
import type { Place } from '../casa/room';
import type { Board } from './board';
import type { Muscle } from './coach/body';
import { LOOSE, WAIT, WAVE } from './coach/idle';
import { lengthOf } from './coach/move';
import { MOVES } from './coach/moves/index';
import { listen, pickUp, putDown, type News, type SheetId } from './desk';
import type { Gym } from './gym';
import type { Free, Mat } from './mat';
import { BOARD, CHART, MAT } from './plan';
import { otherWay, workOf } from './sheets/inked';
import { EASY } from './sheets/people';

/** The muscles that are best seen from behind. */
const BEHIND = new Set<Muscle>(['triceps', 'back', 'rear', 'lower', 'glutes', 'hamstrings', 'calves']);
/** How long the coach goes on when nobody touches anything, in seconds. All of that takes battery. */
const PATIENCE = { hall: 14, sheet: 60 };
const frame = (at: { x: number; y: number; wide: number; high: number; z: number }) => new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(at.x, at.y, at.z), new THREE.Vector3(at.wide, at.high, 0));

/** The three places in the gym. The coach is busy in two of them. */
export function places(casa: Casa, { stage, door }: Gym, mat: Mat, board: Board): Place[] {
  const { coach } = mat;
  /** A phone may show it thirty times a second instead of sixty. Nobody sees it, but the battery does. */
  const PACE = casa.small ? 33 : 0;
  /** Somebody trains, so everything goes on, whatever happens. */
  let training = false;
  /** Somebody does not want to see it move, or slower. */
  let halted = casa.still;
  let slow = false;
  let glad = 0;
  /** For how long it has been standing around, in seconds. */
  let stood = 0;
  /** When somebody has last seen it, in milliseconds. Nobody has so far. */
  let seen = -Infinity;
  let until = performance.now() + PATIENCE.hall * 1000;
  let doing = '';
  /** The coach, everything that changes because of it, and whether it stands in the sun. */
  const [body, part] = [new THREE.Box3(), new THREE.Box3()];
  let shades = false;
  /** Whether the camera walks around it. */
  let around = false;

  const awake = (seconds: number) => {
    until = Math.max(until, performance.now() + seconds * 1000);
    // Where nothing moves, somebody has just put everything where it belongs.
    if (casa.still) casa.wake();
    else casa.next();
  };
  const rest = () => {
    doing = '';
    mat.show({ move: WAIT });
  };

  /** Does what the sheets say. */
  function heed(news: News): boolean {
    if ('time' in news) {
      training = !!news.time && !news.time.paused;
      board.time(news.time);
    } else if ('cheer' in news) glad = 3.2;
    else if (news.show) {
      const { show: id, side, back } = news;
      const mirrored = otherWay(id, side);
      const name = `${id} ${mirrored} ${!!back}`;
      // Whoever does it already goes on with it.
      if (name !== doing) mat.show({ move: MOVES[id], work: workOf(id), mirrored, back });
      doing = name;
    } else if (news.muscle) {
      doing = '';
      mat.show({ move: { ...EASY, from: BEHIND.has(news.muscle) ? 156 : 22 }, work: { [news.muscle]: 1 } });
    } else rest();
    if (casa.still) finish();
    awake(PATIENCE.sheet);
    return !casa.still;
  }
  /** For whoever asked for less movement: straight to where it would end up. */
  const finish = () => {
    coach.update(9);
    mat.update(1, true);
    stage.stir(false);
  };

  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove'] as const)
    addEventListener(type, () => casa.here.startsWith('gym') && until - performance.now() < PATIENCE.hall * 1000 && awake(casa.here === 'gym' ? PATIENCE.hall : PATIENCE.sheet), { passive: true });

  /** What a sheet leaves free for the coach. It only changes with the window. */
  const free = new Map<string, Free>();

  const place = (id: SheetId, handle: THREE.Box3, more: Partial<Place>): Place => {
    const root = casa.root.querySelector<HTMLElement>(`[data-gym="${id}"]`)!;
    const sheet = root.querySelector<HTMLElement>('.sheet')!;
    listen(id, heed);
    return {
      id: `gym/${id}`,
      root,
      handle,
      resize() {
        const { width, height } = casa;
        const beside = !casa.stacked;
        free.set(id, beside ? { x: 0, y: 0, w: width - sheet.offsetWidth - 28, h: height } : { x: 0, y: 0, w: width, h: height * 0.42 });
      },
      pose: (width, height) => mat.pose(width, height, room(id)),
      approach: () => {
        casa.pace = PACE;
        until = 0;
        awake(PATIENCE.sheet);
        void pickUp(id);
      },
      leave: () => {
        casa.pace = 0;
        putDown(id);
        until = 0;
        awake(PATIENCE.hall);
      },
      ...more,
    };
  };
  /** On a phone the switches for the coach need some of it too. */
  const room = (id: SheetId): Free => {
    const it = free.get(id)!;
    return training || !casa.stacked ? it : { ...it, h: it.h - 44 };
  };

  // Turning the coach around by hand.
  for (const turn of casa.root.querySelectorAll<HTMLElement>('[data-gym] .turn')) {
    const bar = turn.parentElement!;
    bar.hidden = false;
    let last: [number, number] | null = null;
    const by = (a: number, b: number) => {
      mat.drag(a, b);
      mat.swaying = false;
      const from = mat.turned;
      turn.setAttribute('aria-valuenow', String(from));
      turn.setAttribute('aria-valuetext', ['From the front', 'From its left', 'From behind', 'From its right'][Math.round(from / 90) % 4]!);
      awake(PATIENCE.sheet);
    };
    turn.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      turn.setPointerCapture(e.pointerId);
      last = [e.clientX, e.clientY];
      casa.pace = 0;
    });
    turn.addEventListener('pointermove', (e) => {
      if (!last) return;
      by((last[0] - e.clientX) * 0.42, (e.clientY - last[1]) * 0.22);
      last = [e.clientX, e.clientY];
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) turn.addEventListener(type, () => {
      last = null;
      casa.pace = PACE;
    });
    turn.addEventListener('keydown', (e) => {
      const way = { ArrowLeft: [15, 0], ArrowRight: [-15, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key];
      if (!way) return;
      e.preventDefault();
      by(way[0]!, way[1]!);
    });
    const [slower, halt] = bar.querySelectorAll('button') as unknown as [HTMLButtonElement, HTMLButtonElement];
    slower.addEventListener('click', () => {
      slow = !slow;
      show();
      awake(PATIENCE.sheet);
    });
    halt.addEventListener('click', () => {
      halted = !halted;
      show();
      awake(PATIENCE.sheet);
    });
  }
  /** There is a pair of switches in every place, and they all say the same. */
  const show = () => {
    for (const bar of casa.root.querySelectorAll('[data-gym] .tempo')) {
      const [slower, halt] = bar.querySelectorAll('button');
      slower!.setAttribute('aria-pressed', String(slow));
      halt!.setAttribute('aria-pressed', String(halted));
    }
  };
  show();

  rest();
  if (casa.still) finish();
  const workout = place('workout', mat.handle, {
    reach: (on) => {
      if (!on || casa.still || casa.here !== 'gym') return;
      glad = Math.max(glad, 1.4);
      awake(PATIENCE.hall);
    },
    update: (_, dt) => {
      // From the library somebody sees the library's door, which is in the same place, and opens.
      door.group.visible = casa.here.startsWith('gym') && !casa.passing;
      // Somebody opens the door, or comes back after a while.
      const now = performance.now();
      if (now - seen > 1500 && !casa.here.includes('/') && !casa.still) {
        glad = 2.6;
        awake(PATIENCE.hall);
      }
      seen = now;
      const plays = !halted && (training || performance.now() < until);
      // A wave, and then back to what it was.
      if (glad > 0 && coach.doing !== WAVE && plays && !doing) coach.give({ move: WAVE });
      if (glad > 0 && (glad -= dt) <= 0 && coach.doing === WAVE) rest();
      // Standing around makes stiff.
      if (coach.doing === WAIT && plays) {
        if ((stood += dt) > 5) coach.give({ move: LOOSE });
      } else if (coach.doing === LOOSE && (stood += dt) > 5 + lengthOf(LOOSE) * 4) {
        rest();
        stood = -8;
      } else if (coach.doing !== LOOSE) stood = Math.min(stood, 0);
      coach.playing = plays;
      coach.speed = slow && !training ? 0.45 : 1;
      // Whoever gets dizzy sees the coach move, and nothing else.
      mat.swaying &&= plays && !casa.blinks;
      const { busy, moved } = coach.update(dt);
      mat.around(part);
      if (moved) shades = stage.cast(coach.figure.bounds(body), part, shades);
      // From its own sheets the camera walks around the coach. From anywhere else it stands still, and only the coach moves.
      const turns = (mat.update(dt, casa.blinks) || (busy && mat.swaying)) && (casa.here === 'gym/workout' || casa.here === 'gym/exercises');
      const turned = around;
      around = turns;
      // Where the camera has stopped, there is one last picture of everything.
      return turns || turned || (busy && part);
    },
  });
  // From the chart on the wall to the coach, because that is who shows it.
  const exercises = place('exercises', frame(CHART), { middle: () => new THREE.Vector3(MAT.x, MAT.high + 0.95, MAT.z) });
  const diary = place('diary', frame(BOARD), {
    pose: (width, height) => {
      const { x, y, w, h } = free.get('diary')!;
      const scale = Math.min((w * 0.84) / (BOARD.wide + 0.1), (h * 0.6) / BOARD.high);
      return facing(new THREE.Vector3(BOARD.x, BOARD.y, BOARD.z), 0, scale, 0.3, width, height, x + w / 2, y + h * (casa.stacked ? 0.54 : 0.42));
    },
    update: (_, dt) => board.update(dt) && frame(BOARD),
  });
  board.still = casa.still;
  return [workout, exercises, diary];
}
