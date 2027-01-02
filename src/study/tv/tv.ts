import type * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import type { Place } from '../../casa/room';
import { air } from '../stuff';
import { Pane } from '../../casa/pane';
import { SET } from '../plan';
import { facing } from '../../casa/pose';
import { FEET, outside, switchAt, TALL, TelevisionSet, WIDE, type Drawing } from './set';
import { teletext } from './teletext';
import type { Rgb } from '../../casa/light';

const $ = <T extends HTMLElement>(q: string, root: ParentNode) => root.querySelector<T>(q)!;
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** A normal lens, close by, so the room is around you. */
const LENS = 0.44;
/** How much of its light a full white screen gives to the room. */
const SHINE = 5.5;

export function tv(casa: Casa, scene: THREE.Scene): Place {
  const root = $('.tv', document);
  const glass = $<HTMLCanvasElement>('.glass', root);
  const remote = $('.remote', root);
  const pane = new Pane(root, () => casa.wake());
  const set = new TelevisionSet(glass);
  scene.add(set.group);

  /** In front of it, close enough to touch. Then the page draws the picture, and the room does not have to. */
  const near = () => casa.here === 'study/tv' && !casa.flying;
  const goal: Rgb = [0, 0, 0];
  let hovered = false;
  const decoder = teletext(root, casa.still, () => casa.where() === 'study/tv', () => casa.sees('study'), (glow, power) => {
    glow.forEach((v, i) => (goal[i] = v * power * SHINE));
    if (!near()) set.refresh();
    set.lamp(decoder?.on ?? false, hovered || power > 0);
    // Somebody may have left it on, and be three rooms away by now.
    if (casa.sees('study')) casa.wake();
  });

  /* Laying it out ----------------------------------------------------------------------------- */

  let drawing: Drawing = WIDE;
  /** Pixels in one unit of the drawing, and where the glass is. */
  let unit = 1;
  let at = { x: 0, y: 0 };

  function measure(): void {
    const { width, height } = casa;
    const tall = width < 760 && height > width;
    // What a phone leaves of its window between its own bars.
    const short = tall && height < 720;
    root.classList.toggle('tall', tall);
    root.classList.toggle('short', short);
    root.classList.toggle('low', !tall && height < 660);
    const hand = { w: remote.offsetWidth, h: remote.offsetHeight };
    let [left, top, inner] = [0, 0, 0];
    let next = WIDE;
    if (tall) {
      unit = (width - 16) / outside(TALL)[0];
      const frame = outside(TALL)[1] - TALL.glass[1];
      // The remote gets what it needs, and the glass whatever is left, within reason.
      const [gap, foot] = short ? [16, 9] : [26, 14];
      const high = Math.round(clamp((height - 66 - gap - hand.h - foot) / unit - frame, TALL.glass[0] * 0.75, TALL.glass[0] * 1.06));
      next = { ...TALL, glass: [TALL.glass[0], high] };
      left = 8;
      top = 66;
      const under = top + (frame + high) * unit + gap;
      inner = Math.max(height, Math.floor(under + hand.h + foot));
      root.style.setProperty('--rx', '8px');
      root.style.setProperty('--ry', `${Math.max(under, height - hand.h - foot)}px`);
    } else {
      const [wide, high] = outside(WIDE);
      const gap = clamp(width * 0.05, 24, 96);
      unit = Math.min((width - gap - hand.w - 40) / wide, (width * 0.54) / WIDE.glass[0], (height - (height < 660 ? 96 : 172)) / (high + FEET), 1.42);
      left = (width - (wide * unit + gap + hand.w)) / 2;
      // On a tall window it stands higher up, or most of the picture would be ceiling.
      const spare = height - (high + FEET) * unit;
      const under = Math.max(height < 660 ? 24 : 50, (spare - 190) * 0.42);
      top = spare - under;
      inner = Math.max(height, hand.h + 90);
      root.style.setProperty('--rx', `${left + wide * unit + gap}px`);
      root.style.setProperty('--ry', `${Math.max(70, height - hand.h - Math.max(30, under - 20))}px`);
    }
    if (next.glass.join() !== drawing.glass.join()) set.build(next);
    drawing = next;
    const box = (name: string, x: number, y: number, w: number, h: number) => {
      const el = $(name, root);
      el.style.cssText = `left:${left + x * unit}px;top:${top + y * unit}px;width:${w * unit}px;height:${h * unit}px;`;
      return { x: left + (x + w / 2) * unit, y: top + (y + h / 2) * unit };
    };
    const d = drawing;
    at = box('.glass', d.side + d.rim, d.top + d.rim, ...d.glass);
    glass.style.borderRadius = `${d.corners[2] * unit}px`;
    const [sx, sy] = switchAt(d);
    const wide = Math.max(d.switch[0], 48 / unit);
    const high = Math.max(d.switch[1], 44 / unit);
    box('.switch', sx - wide / 2, sy - high / 2, wide, high);
    pane.size(width, inner);
  }

  /* The place --------------------------------------------------------------------------------- */

  addEventListener('keydown', (e) => {
    if (near() && !e.defaultPrevented) decoder.key(e);
  });

  let waiting = 0;
  const letters = () => set.letters().then(() => casa.wake(), () => undefined);
  casa.spare(() => decoder.heat());
  casa.spare(letters);
  return {
    id: 'study/tv',
    root,
    handle: set.body,
    pose: (width, height) => ({
      ...facing(set.middle, SET.turn, unit / set.unit, LENS, width, height, at.x, at.y - pane.y),
      // Somebody dims the lights, as people do.
      exposure: 0.42 + casa.light.night * 0.16,
    }),
    reach(on) {
      hovered = on;
      decoder.tease(on);
      set.lamp(decoder.on, on || decoder.on);
    },
    approach() {
      decoder.heat();
      void letters();
      set.refresh();
      pane.to(0, 0);
    },
    arrive() {
      decoder.tuneIn();
      waiting = window.setTimeout(() => decoder.power(true), casa.still ? 0 : 420);
    },
    leave() {
      clearTimeout(waiting);
      set.refresh();
    },
    update(_, dt) {
      const now = air.uLight.value[4]!;
      const k = 1 - Math.exp(-dt * 11);
      const away = Math.max(Math.abs(goal[0] - now.r), Math.abs(goal[1] - now.g), Math.abs(goal[2] - now.b));
      if (away < 0.003) {
        now.setRGB(...goal);
        return false;
      }
      now.setRGB(now.r + (goal[0] - now.r) * k, now.g + (goal[1] - now.g) * k, now.b + (goal[2] - now.b) * k);
      return true;
    },
    resize: measure,
  };
}
