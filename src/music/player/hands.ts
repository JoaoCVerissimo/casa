import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { aim, type Pose } from '../../casa/pose';
import { AMP, DECK, PLAYER, SLEEVE } from '../plan';
import { VOLUME } from './amp';
import type { Deck } from './deck';
import { ARM, DISC, PIVOT, PLATTER } from './groove.ts';
import { FADER, KEYS, LEVER, SURFACE, type Turntable } from './turntable';

/** Everything on the player that somebody can take hold of. */
type Part = 'arm' | 'record' | 'start' | '33' | '45' | 'lever' | 'fader' | 'volume' | 'sleeve';

const SAYS: Record<Part, string> = {
  arm: 'Take the needle somewhere else',
  record: 'Hold the record, or turn it by hand',
  start: 'Start or stop',
  33: '33⅓ turns a minute',
  45: '45 turns a minute',
  lever: 'Lift or lower the needle',
  fader: 'A little slower or faster',
  volume: 'Volume',
  sleeve: 'Pick another record',
};
/** These are held, and the others are pressed. */
const HELD = new Set<Part>(['arm', 'record', 'fader', 'volume']);

/** The arm as a line, seen from where it turns: how far to the side, and how far along. */
const LINE = [[0, 0.03], [0.0022, 0.09], [0.012, 0.128], [0.0226, 0.16], [0.0256, 0.186], [0.0175, 0.2133], [0, ARM], [-0.004, ARM + 0.01]] as const;

const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
/** How far something is from a rectangle around a point. */
const beside = (dx: number, dy: number, w: number, h: number) => Math.hypot(Math.max(0, Math.abs(dx) - w / 2), Math.max(0, Math.abs(dy) - h / 2));

/** Lets people touch the player itself, and not only the words next to it. */
export function hands(casa: Casa, layer: HTMLElement, deck: Deck, table: Turntable, pose: (width: number, height: number) => Pose): void {
  const camera = new THREE.PerspectiveCamera();
  const way = new THREE.Vector3();
  const from = new THREE.Vector3();

  /** What is under a spot in the window: a point that far up, seen from the middle of the player. And how much of a metre one pixel is there. */
  const flat = (x: number, y: number, up: number) => {
    const { width, height } = casa;
    const from_ = pose(width, height);
    aim(camera, from_, width / height);
    from.copy(camera.position);
    way.set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(from).normalize();
    const far = (DECK + up - from.y) / way.y;
    return { x: from.x + way.x * far - PLAYER.x, z: from.z + way.z * far - PLAYER.z, pixel: (far * from_.lens * 2) / height };
  };
  /** The same on something upright in front of it: across and up, from the middle of the amplifier. */
  const front = (x: number, y: number, out: number) => {
    const { pixel } = flat(x, y, 0);
    const far = (AMP.z + out - from.z) / way.z;
    return { x: from.x + way.x * far - AMP.x, y: from.y + way.y * far - AMP.y - AMP.high / 2, pixel };
  };

  function at(x: number, y: number, finger: boolean): Part | null {
    // Nothing can be touched while it is in the air.
    const { state, change } = deck;
    const near = finger ? 24 : 13;
    const on = flat(x, y, SURFACE);
    if (!change) {
      const above = flat(x, y, SURFACE + 0.011);
      const [dx, dz] = [above.x - PIVOT.x, above.z - PIVOT.z];
      const [s, c] = [Math.sin(state.swing), Math.cos(state.swing)];
      const [side, along] = [dx * c + dz * s, dz * c - dx * s];
      let least = Infinity;
      for (let i = 1; i < LINE.length; i++) {
        const [[a, b], [p, q]] = [LINE[i - 1]!, LINE[i]!];
        const t = clamp(((side - a) * (p - a) + (along - b) * (q - b)) / ((p - a) ** 2 + (q - b) ** 2), 0, 1);
        least = Math.min(least, Math.hypot(side - a - (p - a) * t, along - b - (q - b) * t) - (i > 5 ? 0.009 : 0.004));
      }
      if (least < above.pixel * (finger ? 15 : 7)) return 'arm';
    }
    const small: [Part, number][] = [];
    const key = flat(x, y, 0.006);
    for (const [name, { at: [kx, kz], size }] of Object.entries(KEYS)) small.push([name as Part, beside(key.x - kx, key.z - kz, size[0], size[1]) / key.pixel]);
    small.push(['lever', beside(key.x - LEVER.x, key.z - LEVER.z - 0.016, 0.01, 0.042) / key.pixel]);
    small.push(['fader', beside(key.x - FADER.x, key.z - FADER.z, 0.021, FADER.half * 2 + 0.012) / key.pixel]);
    const knob = front(x, y, 0.018);
    small.push(['volume', Math.max(0, Math.hypot(knob.x - VOLUME.x, knob.y - VOLUME.y) - VOLUME.r) / knob.pixel]);
    small.sort((a, b) => a[1] - b[1]);
    const [first, far] = small[0]!;
    if (!far) return first;
    if (!change && Math.hypot(on.x - PLATTER.x, on.z - PLATTER.z) < DISC.edge) return 'record';
    if (far < near) return first;
    const card = table.sleeveAt(from, way);
    return card && Math.abs(card.x) < SLEEVE / 2 && card.y > 0 && card.y < SLEEVE ? 'sleeve' : null;
  }

  /** What a hand is on, and what it has to remember. */
  let held: { part: Part; id: number; finger: boolean; was: number; x: number; y: number; far: boolean } | null = null;

  const swingOf = (x: number, y: number) => {
    const p = flat(x, y, SURFACE + 0.011);
    return Math.atan2(PIVOT.x - p.x, p.z - PIVOT.z);
  };
  const angleOf = (x: number, y: number) => {
    const p = flat(x, y, SURFACE);
    return Math.atan2(p.z - PLATTER.z, p.x - PLATTER.x) / (Math.PI * 2);
  };
  const pitchOf = (x: number, y: number) => ((flat(x, y, 0.01).z - FADER.z) / FADER.half) * 8;
  const setPitch = (to: number) => {
    // It clicks in at the middle, and everybody is glad when it does.
    const pitch = Math.abs(to) < 0.4 ? 0 : Math.round(clamp(to, -8, 8) * 10) / 10;
    if (pitch !== deck.state.pitch) deck.do({ do: 'pitch', pitch });
  };

  const look = (part: Part | null, busy = false) => {
    layer.style.cursor = !part ? '' : busy ? 'grabbing' : HELD.has(part) ? 'grab' : 'pointer';
    if (layer.title !== (part ? SAYS[part] : '')) layer.title = part ? SAYS[part] : '';
  };

  layer.addEventListener('pointerdown', (e) => {
    if (e.button || held) return;
    const finger = e.pointerType !== 'mouse';
    const part = at(e.clientX, e.clientY, finger);
    if (!part) return;
    e.preventDefault();
    layer.setPointerCapture(e.pointerId);
    const { state } = deck;
    held = { part, id: e.pointerId, finger, was: 0, x: e.clientX, y: e.clientY, far: false };
    if (part === 'arm') {
      held.was = state.swing - swingOf(e.clientX, e.clientY);
      deck.do({ do: 'carry', swing: state.swing });
    } else if (part === 'record') {
      held.was = angleOf(e.clientX, e.clientY);
      deck.do({ do: 'hold' });
    } else if (part === 'fader') {
      // Next to the slide, it comes to where the hand is.
      const off = state.pitch - pitchOf(e.clientX, e.clientY);
      held.was = Math.abs(off) < 1.6 ? off : 0;
      setPitch(pitchOf(e.clientX, e.clientY) + held.was);
    } else if (part === 'volume') held.was = deck.volume;
    else if (part in table.pressed) table.pressed[part as keyof typeof table.pressed] = 1;
    look(part, true);
    casa.wake();
  });

  layer.addEventListener('pointermove', (e) => {
    if (!held) return look(at(e.clientX, e.clientY, false));
    if (e.pointerId !== held.id) return;
    const { part, was, x, y } = held;
    held.far ||= Math.hypot(e.clientX - x, e.clientY - y) > 6;
    if (part === 'arm') deck.do({ do: 'carry', swing: swingOf(e.clientX, e.clientY) + was });
    else if (part === 'record') {
      const now = angleOf(e.clientX, e.clientY);
      const by = now - was - Math.round(now - was);
      held.was = now;
      deck.do({ do: 'turn', by });
    } else if (part === 'fader') setPitch(pitchOf(e.clientX, e.clientY) + was);
    else if (part === 'volume') deck.volume = was + (e.clientX - x - (e.clientY - y)) / 190;
  });

  /** Lets go. Whoever has not changed their mind has pressed something. */
  const free = (e: PointerEvent, meant: boolean) => {
    if (!held || e.pointerId !== held.id) return;
    const { part, finger, far } = held;
    held = null;
    if (part in table.pressed) table.pressed[part as keyof typeof table.pressed] = 0;
    if (part === 'arm') deck.do({ do: 'drop' });
    else if (part === 'record') deck.do({ do: 'let go' });
    else if (meant && !HELD.has(part) && at(e.clientX, e.clientY, finger) === part) {
      if (part === 'start') (deck.state.on ? deck.stop() : deck.play());
      else if (part === '33' || part === '45') deck.do({ do: 'rpm', rpm: part === '33' ? 33 : 45 });
      else if (part === 'lever') deck.do({ do: deck.state.down || deck.state.lower ? 'lift' : 'lower' });
      else if (part === 'sleeve' && !far) void casa.go('music/records');
    }
    look(finger ? null : at(e.clientX, e.clientY, false));
    casa.wake();
  };
  layer.addEventListener('pointerup', (e) => free(e, true));
  for (const type of ['pointercancel', 'lostpointercapture'] as const) layer.addEventListener(type, (e) => free(e, false));
  // A finger on the player moves the player. A finger next to it moves the page.
  layer.addEventListener('touchstart', (e) => {
    const [touch] = e.changedTouches;
    if (touch && at(touch.clientX, touch.clientY, true)) e.preventDefault();
  }, { passive: false });
  // The space bar does what it does everywhere else.
  addEventListener('keydown', (e) => {
    if (e.key !== ' ' || e.defaultPrevented || e.repeat || casa.here !== 'music/player' || (e.target as Element).closest?.('a, button, input, select, textarea')) return;
    e.preventDefault();
    if (deck.playing) deck.stop();
    else deck.play();
  });
  layer.addEventListener('dblclick', (e) => {
    if (at(e.clientX, e.clientY, false) === 'fader') deck.do({ do: 'pitch', pitch: 0 });
  });
  layer.addEventListener('wheel', (e) => {
    const part = at(e.clientX, e.clientY, false);
    if (part !== 'volume' && part !== 'fader') return;
    e.preventDefault();
    const by = -Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60);
    if (part === 'volume') deck.volume += by * 0.04;
    else deck.do({ do: 'pitch', pitch: Math.round((deck.state.pitch - by * 0.4) * 10) / 10 });
  }, { passive: false });
}
