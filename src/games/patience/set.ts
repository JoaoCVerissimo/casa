import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import type { Casa } from '../../casa/casa';
import { ease } from '../../casa/gadget';
import type { Place } from '../../casa/room';
import { lettering } from '../../casa/shell';
import { suit, type Suit } from '../patterns';
import { FLAT, Front, NONE, put } from '../front';
import { CARDS } from '../plan';
import { open } from '../sounds';
import { made, probe } from '../stuff';
import { layerOf, pointer, table } from '../table';
import { ACROSS, back, DOWN, faces } from './faces';
import { patience } from './game';
import { CARD, EDGE, laid, next, pointed, SPOTS, spot } from './layout';
import { taken, type Card, type Spot } from './rules';

const { x: X, z: Z, top: TOP } = CARDS;
/** How long a card is on its way, in seconds, and how far a finger has to go before that means dragging. */
const [LONG, FAR] = [0.26, 7];

interface One {
  now: THREE.Vector3;
  was: THREE.Vector3;
  goal: THREE.Vector3;
  /** 0 on its back, 1 on its face, on the way there. */
  up: number;
  face: number;
  gone: number;
  wait: number;
  /** Where it lies in its pile. */
  over: number;
}

/** The cards on their table. */
export function cards(casa: Casa, renderer: THREE.WebGLRenderer): Place {
  const game = patience();
  const front = new Front(renderer);
  const paper = { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.32 } as const;
  const [upper, lower] = [sheet(1), sheet(-1)];
  upper.setAttribute('tile', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 52 }, (_, i) => [(i % ACROSS) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1) / DOWN, 1 / ACROSS, 1 / DOWN]).flat()), 4));
  const lit = probe('cards');
  const colour = '#f1ece1';
  const fronts = front.many(upper, made({ map: faces(casa.small), tiles: true, colour, skin: paper, lit }), 52);
  const backs = front.many(lower, made({ map: back(), colour, skin: paper, lit }), 52);
  /** What a card in the air does to the table. */
  const shades = front.many(FLAT, new Bright({ color: '#050302', map: soft(), transparent: true, opacity: 0.42, depthWrite: false }), 52, -1);
  /** Around whatever has been picked up, is a good idea, or is where the keyboard is. */
  const rings = front.many(FLAT, new Bright({ map: frame(), transparent: true, depthWrite: false }), 3, 2);
  rings.setColorAt(0, LIGHT);

  // Where cards belong is embroidered on the cloth.
  const marks = new THREE.Mesh(new THREE.PlaneGeometry(EDGE.x * 2, EDGE.z * 2).rotateX(-Math.PI / 2), new Bright({ color: '#d9c58a', map: places(), transparent: true, opacity: 0.4, depthWrite: false }));
  marks.position.set(X, TOP + 0.0004, Z);
  marks.renderOrder = -2;
  front.scene.add(marks);

  const all: One[] = Array.from({ length: 52 }, () => ({ now: new THREE.Vector3(X, TOP, Z), was: new THREE.Vector3(), goal: new THREE.Vector3(), up: 0, face: 0, gone: 1, wait: 0, over: 0 }));
  /** Whatever somebody holds: the cards, where the first one was taken, and where the hand is. */
  let held: { cards: readonly Card[]; from: Spot; dx: number; dz: number; at: THREE.Vector3 } | null = null;

  /** Sends every card to where it should be. */
  function settle(now = false, deals = false): void {
    for (const l of laid(game.table)) {
      const it = all[l.card]!;
      const [x, y, z] = [X + l.x, TOP + 0.0008 + l.over * CARD.thick, Z + l.z];
      const up = Number(l.up);
      if (!now && !deals && it.goal.x === x && it.goal.y === y && it.goal.z === z && it.face === up) continue;
      it.was.copy(it.now);
      it.goal.set(x, y, z);
      it.face = up;
      it.over = l.over;
      it.gone = now ? 1 : 0;
      // They are dealt one after the other, from the left to the right.
      it.wait = deals && l.spot.startsWith('pile') ? (Number(l.spot[5]) + l.over * 2) * 0.045 : 0;
      if (!now) continue;
      it.now.copy(it.goal);
      it.up = up;
    }
  }

  const turn = new THREE.Quaternion();
  const axis = new THREE.Vector3(0, 0, 1);
  function draw(): void {
    let n = 0;
    all.forEach((it, i) => {
      const { x, y, z } = it.now;
      turn.setFromAxisAngle(axis, (1 - it.up) * Math.PI);
      put(fronts, i, x, y, z, turn);
      put(backs, i, x, y, z, turn);
      const high = y - TOP;
      if (it.gone < 1 || held?.cards.includes(i)) put(shades, n++, x + high * 0.1, TOP + 0.0006, z + high * 0.25, NONE, CARD.wide * 1.24 + high, 1, CARD.high * 1.18 + high);
    });
    shades.count = n;
    n = 0;
    const ring = (at: Spot | null, many: number, colour: THREE.Color) => {
      if (!at || held) return;
      const some = laid(game.table).filter((l) => l.spot === at);
      const [first, last] = [some.at(-Math.max(1, many)), some.at(-1)];
      const [x, z] = first ? [first.x, first.z] : spot(at);
      const long = last && first ? last.z - first.z : 0;
      put(rings, n, X + x, TOP + 0.0012 + (last ? (last.over + 1) * CARD.thick : 0), Z + z + long / 2, NONE, CARD.wide * 1.13, 1, (CARD.high + long) * 1.1);
      rings.setColorAt(n++, colour);
    };
    const { picked, shown, focus } = game;
    if (picked) ring(picked.from, picked.many, LIGHT);
    if (shown) {
      ring(shown.from, shown.many, HINT);
      if (shown.from !== 'stock' && shown.to !== 'stock') ring(shown.to, 1, HINT);
    }
    if (focus && focus !== picked?.from && n < 3) ring(focus, 1, LIGHT);
    rings.count = n;
    for (const it of [fronts, backs, shades, rings]) it.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
  }

  let fresh = true;
  let moves = game.moves;
  settle(true);
  draw();
  game.hear(() => {
    if (game.moves === 0 && moves > 0 && !casa.still) {
      // All of them come from the stock.
      const [x, z] = spot('stock');
      for (const it of all) {
        it.now.set(X + x, TOP + 0.01, Z + z);
        it.up = 0;
      }
      settle(false, true);
    } else settle(casa.still);
    moves = game.moves;
    fresh = true;
    casa.next();
  });

  let left = 0;
  const box = new THREE.Box3(new THREE.Vector3(X - 0.5, TOP - 0.02, Z - 0.43), new THREE.Vector3(X + 0.5, TOP + 0.12, Z + 0.43));
  const place: Place = table(casa, {
    id: 'patience',
    front,
    handle: new THREE.Box3(new THREE.Vector3(X - CARDS.wide / 2, TOP - 0.06, Z - CARDS.deep / 2), new THREE.Vector3(X + CARDS.wide / 2, TOP + 0.05, Z + CARDS.deep / 2)),
    look(tall) {
      const [w, d] = tall ? [0.335, 0.36] : [0.365, 0.365];
      return { points: [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => new THREE.Vector3(X + x!, TOP, Z + z!)), turn: 0, nod: 1.22, lens: 0.32 };
    },
    here(on) {
      if (!on) game.pick(null);
    },
    update(_, dt) {
      if (game.finishing && (left -= dt) <= 0) {
        left = 0.11;
        do game.home();
        while (game.finishing && casa.still);
      }
      let busy = false;
      all.forEach((it, i) => {
        if (held?.cards.includes(i)) {
          const k = held.cards.indexOf(i);
          v.set(held.at.x + held.dx, TOP + 0.03 + k * CARD.thick * 2, held.at.z + held.dz + k * 0.0295);
          if (it.now.distanceToSquared(v) > 1e-9) {
            it.now.lerp(v, casa.still ? 1 : 1 - Math.exp(-dt * (30 - k * 1.2)));
            busy = true;
          }
          return;
        }
        if (it.gone >= 1) return;
        busy = true;
        if ((it.wait -= dt) > 0) return;
        it.gone = Math.min(1, it.gone + dt / LONG);
        const t = ease(it.gone);
        it.now.lerpVectors(it.was, it.goal, t);
        const far = Math.hypot(it.goal.x - it.was.x, it.goal.z - it.was.z);
        // Whatever lay on top stays on top on its way, and nobody turns a card over without lifting it.
        const flips = Math.abs(it.face - it.up) > 0.01 ? 0.045 : 0;
        it.now.y += Math.sin(t * Math.PI) * Math.max(flips, Math.min(0.035, 0.012 + far * 0.05)) + (1 - t) * it.over * CARD.thick;
        it.up += (it.face - it.up) * Math.min(1, t * 1.25);
        if (it.gone === 1) it.up = it.face;
      });
      if (!busy && !fresh) return game.finishing ? 0.05 : false;
      fresh = false;
      draw();
      return box;
    },
  });

  /* For whoever plays with a finger or a mouse. */
  const layer = layerOf(casa, 'patience');
  const where = pointer(casa, () => place, new THREE.Vector3(X, TOP, Z));
  const at = (e: PointerEvent) => {
    const p = where(e);
    return p ? pointed(game.table, p.x - X, p.z - Z) : null;
  };
  let began: { x: number; y: number; on: NonNullable<ReturnType<typeof pointed>> } | null = null;
  layer.addEventListener('pointerdown', (e) => {
    if (e.button || game.finishing) return;
    open();
    const on = at(e);
    began = on ? { x: e.clientX, y: e.clientY, on } : null;
    if (on) layer.setPointerCapture(e.pointerId);
    else game.pick(null);
  });
  layer.addEventListener('pointermove', (e) => {
    const p = where(e);
    if (held && p) {
      held.at.copy(p);
      casa.next();
      return;
    }
    if (began && e.buttons && p && Math.hypot(e.clientX - began.x, e.clientY - began.y) > FAR) {
      const { card, spot: from, many } = began.on;
      const some = card?.up ? taken(game.table, from, many) : [];
      const first = where({ clientX: began.x, clientY: began.y });
      if (card && first && some.length && from !== 'stock') {
        held = { cards: some, from, dx: X + card.x - first.x, dz: Z + card.z - first.z, at: p };
        game.pick(from, many);
      }
      began = null;
    }
    const on = held ? null : at(e);
    layer.style.cursor = held ? 'grabbing' : on && (on.card?.up || on.spot === 'stock') ? 'pointer' : '';
  });
  const release = (e: PointerEvent) => {
    if (held) {
      const { cards: some, from, at: hand, dx, dz } = held;
      held = null;
      for (const c of some) Object.assign(all[c]!, { gone: 0, wait: 0 }).was.copy(all[c]!.now);
      // The nearest spot that will have it.
      const [x, z] = [hand.x + dx - X, hand.z + dz - Z];
      const goals = SPOTS.filter((s) => s !== from && s !== 'stock' && s !== 'waste').map((s) => ({ s, far: Math.hypot(x - next(game.table, s)[0], (z - next(game.table, s)[1]) * 0.6) })).filter((g) => g.far < 0.085).sort((a, b) => a.far - b.far);
      const many = game.picked?.many ?? 1;
      if (e.type === 'pointercancel' || !goals.some(({ s }) => game.move({ from, to: s, many }))) game.pick(null);
    } else if (began && e.type === 'pointerup') {
      const { spot: on, many } = began.on;
      const { picked } = game;
      if (picked && picked.from !== on) {
        // Somebody has touched one card, and now where it should go.
        if (!game.put(on) && many && !game.send(on, many)) game.pick(on, many);
      } else if (picked) game.pick(null);
      else if (!game.send(on, many) && many) game.pick(on, many);
    }
    began = null;
    casa.next();
  };
  layer.addEventListener('pointerup', release);
  layer.addEventListener('pointercancel', release);
  return place;
}

const v = new THREE.Vector3();
const [LIGHT, HINT] = [new THREE.Color('#fff2c4'), new THREE.Color('#ffb52e')];

/** A card with round corners. Its face looks up, or down. */
function sheet(way: 1 | -1): THREE.BufferGeometry {
  const [w, h, r] = [CARD.wide / 2, CARD.high / 2, 0.0055];
  const outline = new THREE.Shape();
  outline.moveTo(-w + r, -h).lineTo(w - r, -h).absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  outline.lineTo(w, h - r).absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  outline.lineTo(-w + r, h).absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  outline.lineTo(-w, -h + r).absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ShapeGeometry(outline, 5);
  const [p, uv] = [g.attributes.position!, g.attributes.uv!];
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARD.wide + 0.5, p.getY(i) / CARD.high + 0.5);
  return g.rotateX(way > 0 ? -Math.PI / 2 : Math.PI / 2);
}

const rounded = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};
const places = () => {
  const k = 1200;
  return lettering(EDGE.x * 2 * k, EDGE.z * 2 * k, (g) => {
    g.strokeStyle = g.fillStyle = '#ffffff';
    g.lineWidth = 3;
    for (const s of SPOTS) {
      const [x, z] = spot(s);
      const [a, b, w, h] = [(EDGE.x + x) * k, (EDGE.z + z) * k, CARD.wide * k, CARD.high * k];
      rounded(g, a - w / 2 + 2, b - h / 2 + 2, w - 4, h - 4, 7);
      g.stroke();
      if (s.startsWith('home')) suit(g, Number(s[5]) as Suit, a, b, 46);
      if (s !== 'stock') continue;
      g.beginPath();
      g.arc(a, b, 20, 0, 7);
      g.stroke();
    }
  });
};
const soft = () => lettering(64, 88, (g) => {
  g.filter = 'blur(6px)';
  g.fillStyle = '#ffffff';
  g.fillRect(9, 10, 46, 68);
});
const frame = () => lettering(128, 176, (g) => {
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  rounded(g, 5, 5, 118, 166, 13);
  g.stroke();
});
