import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { aim, type Pose } from '../../casa/pose';
import type { Crate } from './crate';
import { stack } from './stack';

/** How far a mouse, a finger or a wheel has to go for the next record, in pixels. A finger that swipes means one record, and rarely two. */
const [PULL, SWIPE, ROLL] = [80, 130, 110];
/** Records have some weight. They go on for so many seconds after somebody has let go of them, but not further than so many records. */
const [WEIGHT, FURTHER] = [0.08, 0.55];
/** Whoever does not turn the wheel for so long has arrived. In milliseconds. */
const REST = 130;

/**
 * Lets people flip through the crate: with a wheel, a mouse, a finger, or the arrow keys.
 * Gives back what to do once the records have come to rest, because something else may be under the mouse then.
 */
export function dig(casa: Casa, layer: HTMLElement, crate: Crate, pose: (width: number, height: number) => Pose): () => void {
  const camera = new THREE.PerspectiveCamera();
  const from = new THREE.Vector3();
  const way = new THREE.Vector3();
  const under = (x: number, y: number): number | null => {
    const { width, height } = casa;
    aim(camera, pose(width, height), width / height);
    from.copy(camera.position);
    way.set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(from).normalize();
    return crate.hit(from, way);
  };

  const last = () => stack.items.length - 1;
  /** Holds the records somewhere, maybe between two of them. */
  const hold = (at: number) => {
    crate.goal = Math.min(last() + 0.3, Math.max(-0.3, at));
    stack.go(Math.round(crate.goal));
    casa.wake();
  };
  const settle = (at: number) => {
    stack.go(at);
    crate.goal = stack.at;
    casa.wake();
  };

  let held: { id: number; x: number; y: number; at: number; far: boolean; finger: boolean; pace: number; time: number } | null = null;
  let rolling = { on: 0, from: 0 };
  stack.listen(() => {
    if (!held?.far && !rolling.on) crate.goal = stack.at;
    casa.wake();
  });

  /** Where the mouse is, as long as it is above the crate. */
  let mouse: { x: number; y: number } | null = null;
  const point = (i: number | null) => {
    if (crate.over !== i) casa.wake();
    crate.over = i;
    layer.style.cursor = i === null ? '' : 'pointer';
    const album = i === null ? null : stack.items[i]!.album;
    const says = i === null ? '' : i !== stack.at ? (album?.title ?? 'White Label') : !album ? 'Choose something of your own' : stack.out(i) ? 'It is on the player' : 'Put it on';
    if (layer.title !== says) layer.title = says;
  };

  layer.addEventListener('pointerdown', (e) => {
    if (e.button || held) return;
    layer.setPointerCapture(e.pointerId);
    held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: crate.goal, far: false, finger: e.pointerType !== 'mouse', pace: 0, time: e.timeStamp };
  });
  layer.addEventListener('pointermove', (e) => {
    mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
    if (!held) return point(e.pointerType === 'mouse' ? under(e.clientX, e.clientY) : null);
    if (e.pointerId !== held.id) return;
    // On a phone, up and down is for the page.
    const [dx, dy] = [e.clientX - held.x, held.finger ? 0 : e.clientY - held.y];
    if (!held.far && Math.hypot(dx, dy) < 7) return;
    if (!held.far) {
      held.far = true;
      point(null);
      layer.style.cursor = 'grabbing';
    }
    // Whoever pulls one towards them sees the next one, and so does whoever pushes it to the side.
    const at = held.at + (Math.abs(dx) > Math.abs(dy) ? -dx : dy) / (held.finger ? SWIPE : PULL);
    const dt = Math.max(1, e.timeStamp - held.time) / 1000;
    held.pace += ((at - crate.goal) / dt - held.pace) * Math.min(1, dt * 14);
    held.time = e.timeStamp;
    hold(at);
  });
  const free = (e: PointerEvent, meant: boolean) => {
    if (!held || held.id !== e.pointerId) return;
    const { at, far, pace, finger, time } = held;
    held = null;
    // It goes on for a moment, unless somebody has held it still before letting go.
    const on = e.timeStamp - time < 90 ? Math.min(FURTHER, Math.max(-FURTHER, pace * WEIGHT)) : 0;
    if (far) settle(meant ? Math.round(crate.goal + on) : at);
    else if (meant) {
      const i = under(e.clientX, e.clientY);
      if (i !== null && i !== stack.at) settle(i);
      else if (i !== null && stack.put()) void casa.go('music/player');
    }
    point(finger || !meant ? null : under(e.clientX, e.clientY));
  };
  layer.addEventListener('pointerup', (e) => free(e, true));
  for (const type of ['pointercancel', 'lostpointercapture'] as const) layer.addEventListener(type, (e) => free(e, false));
  layer.addEventListener('pointerleave', () => {
    mouse = null;
    if (!held) point(null);
  });

  layer.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    const by = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 34 : 1);
    if (!rolling.on) rolling.from = crate.goal = stack.at;
    clearTimeout(rolling.on);
    rolling.on = window.setTimeout(() => {
      rolling.on = 0;
      // One small push on the wheel means the next one, even if it was not far enough for that.
      const gone = crate.goal - rolling.from;
      settle(Math.abs(gone) > 0.03 && Math.abs(gone) < 0.5 ? rolling.from + Math.sign(gone) : Math.round(crate.goal));
    }, REST);
    hold(crate.goal + Math.min(1, Math.max(-1, by / ROLL)));
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || casa.here !== 'music/records' || casa.flying) return;
    const on = e.target as Element;
    if (on.closest?.('input, select, textarea')) return;
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by) settle(stack.at + by);
    else if (e.key === 'Enter' && !on.closest?.('a, button')) {
      if (stack.put()) void casa.go('music/player');
    } else return;
    e.preventDefault();
  });

  return () => {
    if (mouse && !held) point(under(mouse.x, mouse.y));
  };
}
