/** Turning something with a finger or a mouse, and getting closer to it with two fingers or the wheel. */
export interface Hands {
  /** Somebody pulls it that far, in pixels. */
  turn(dx: number, dy: number): void;
  /** Somebody wants to see it that many times larger, around that point. */
  zoom?(by: number, x: number, y: number): void;
  /** Somebody touches it there and lets go again. */
  tap?(x: number, y: number): void;
  /** A mouse is over it there, or not any more. */
  over?(x: number | null, y: number): void;
}

/** How much of its speed something keeps for each sixtieth of a second after somebody has let go. */
const GLIDE = 0.93;
/** How far a finger may slip and still mean a touch, in pixels. */
const SLIP = 7;

/**
 * Listens to all of that on some part of the page. Whoever lets go while it moves sees it glide on for a moment,
 * unless they have told their computer that nothing should.
 */
export function handled(layer: HTMLElement, hands: Hands, still = false): void {
  const down = new Map<number, [x: number, y: number]>();
  let [moved, vx, vy, last, frame] = [0, 0, 0, 0, 0];
  const stop = () => cancelAnimationFrame(frame);
  // A button that puts everything back would lose against something that still glides on.
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, stop, true);
  const glide = () => {
    vx *= GLIDE;
    vy *= GLIDE;
    if (Math.hypot(vx, vy) < 0.25) return;
    hands.turn(vx, vy);
    frame = requestAnimationFrame(glide);
  };
  /** Where both fingers are: how far from each other, and what is in between. */
  const both = (): [far: number, x: number, y: number] => {
    const [a, b] = [...down.values()] as [[number, number], [number, number]];
    return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  layer.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    layer.setPointerCapture(e.pointerId);
    down.set(e.pointerId, [e.clientX, e.clientY]);
    if (down.size === 1) moved = vx = vy = 0;
    else moved = SLIP + 1;
    layer.classList.add('held');
  });
  layer.addEventListener('pointermove', (e) => {
    const was = down.get(e.pointerId);
    if (!was) {
      if (e.pointerType === 'mouse') hands.over?.(e.clientX, e.clientY);
      return;
    }
    if (down.size > 2) return;
    const before = down.size === 2 ? both() : null;
    down.set(e.pointerId, [e.clientX, e.clientY]);
    if (before) {
      const [far, x, y] = both();
      hands.turn(x - before[1], y - before[2]);
      if (before[0] > 10 && far > 10) hands.zoom?.(far / before[0], x, y);
      return;
    }
    const [dx, dy] = [e.clientX - was[0], e.clientY - was[1]];
    moved += Math.hypot(dx, dy);
    if (moved <= SLIP) {
      // Not yet. If it goes on, nothing of it gets lost.
      down.set(e.pointerId, was);
      moved = Math.hypot(dx, dy);
      if (moved <= SLIP) return;
      down.set(e.pointerId, [e.clientX, e.clientY]);
    }
    const dt = Math.max(4, e.timeStamp - last);
    last = e.timeStamp;
    const k = Math.min(1, dt / 40);
    [vx, vy] = [vx + ((dx * 16.7) / dt - vx) * k, vy + ((dy * 16.7) / dt - vy) * k];
    hands.turn(dx, dy);
  });
  const up = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    if (down.size) return;
    layer.classList.remove('held');
    if (e.type !== 'pointerup') return;
    if (moved <= SLIP) hands.tap?.(e.clientX, e.clientY);
    // Whoever has held it still for a moment wants it to stay there.
    else if (!still && e.timeStamp - last < 60) frame = requestAnimationFrame(glide);
  };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);
  layer.addEventListener('pointerleave', () => hands.over?.(null, 0));
  if (hands.zoom)
    layer.addEventListener('wheel', (e) => {
      e.preventDefault();
      stop();
      // Some wheels count in lines. And two fingers on a trackpad come in here as well, with a much smaller step.
      const step = e.deltaMode ? e.deltaY * 30 : e.deltaY;
      hands.zoom!(Math.exp(-step * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX, e.clientY);
    }, { passive: false });
}
