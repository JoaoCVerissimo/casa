import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import type { Casa } from '../../casa/casa';
import { ease } from '../../casa/gadget';
import type { Place } from '../../casa/room';
import { lettering } from '../../casa/shell';
import { FLAT, Front, put } from '../front';
import { CHESS } from '../plan';
import { open, sound } from '../sounds';
import { made, probe } from '../stuff';
import { pointer } from '../point';
import { layerOf, table } from '../table';
import { match } from './match';
import { pieces } from './pieces';
import { from, KING, KNIGHT, PAWN, to } from './rules';

const { x: X, z: Z, top: TOP, square: Q } = CHESS;
/** Box and ebony. The board is made of others, so nobody gets lost on it. */
const WOODS = { 1: '#d8ae6e', [-1]: '#341d15' } as const;
/** How long a move takes, in seconds. */
const LONG = 0.46;

/** One of the thirty-two. */
interface Man {
  side: 1 | -1;
  /** What it is, and what it was carved as. Only a pawn can become somebody else. */
  sort: number;
  born: number;
  /** Its square, or null once it has been taken. */
  at: number | null;
  /** Where it is right now, where it came from, where it is going, and how far it has got. */
  now: THREE.Vector3;
  was: THREE.Vector3;
  goal: THREE.Vector3;
  gone: number;
  /** It waits for so many seconds before it sets out. */
  wait: number;
}

/** The pieces on their board. */
export function chess(casa: Casa, renderer: THREE.WebGLRenderer): Place {
  const game = match();
  const front = new Front(renderer);
  const shapes = pieces(casa.small ? 18 : 30);
  const wood = made({ skin: { colour: '#ffffff', grain: 'straight', depth: 0.34, gloss: 0.52 }, tinted: true, lit: probe('chess') });
  const meshes = new Map(Object.entries(shapes).map(([sort, { body, tip }]) => [Number(sort), { body: front.many(body, wood, 20), tip: tip && front.many(tip, wood, 20) }]));
  const shades = front.shades(32, 0.62, 1);

  /* What is marked on the board: whole squares, and where somebody could go. */
  const marks = front.many(FLAT, new Bright({ map: soft(), transparent: true, opacity: 0.5, depthWrite: false }), 5, 0);
  const dots = front.many(FLAT, new Bright({ color: '#16331f', map: dot(), transparent: true, opacity: 0.62, depthWrite: false }), 32, 0);
  const ring = front.many(FLAT, new Bright({ color: '#fff0c0', map: frame(), transparent: true, depthWrite: false }), 1, 2);

  /** Whoever plays black sits on the other side, so for them everything is turned around. */
  const spot = (at: number, out = new THREE.Vector3()) => {
    const way = game.side;
    return out.set(X + ((at & 7) - 3.5) * Q * way, TOP, Z - ((at >> 4) - 3.5) * Q * way);
  };
  /** Next to the board, in two rows, for whoever has been taken. The visitor's own end up on the other side. */
  const tray = (side: 1 | -1, i: number) => {
    const s = side === game.side ? -1 : 1;
    return new THREE.Vector3(X + s * (Q * 4 + 0.062 + Math.floor(i / 8) * 0.044), TOP, Z + s * (3.4 - (i % 8) * 0.98) * 0.05);
  };

  const men: Man[] = [];
  for (const side of [1, -1] as const)
    for (const [sort, many] of [[KING, 1], [5, 1], [4, 2], [3, 2], [KNIGHT, 2], [PAWN, 8]] as const)
      for (let i = 0; i < many; i++) men.push({ side, sort, born: sort, at: null, now: new THREE.Vector3(), was: new THREE.Vector3(), goal: new THREE.Vector3(), gone: 1, wait: 0 });

  /** Sends everybody to where they should be. Nobody goes further than they have to. */
  function settle(atOnce = false): void {
    const { game: { board }, last } = game.shown;
    const free: number[] = [];
    const idle = new Set(men);
    for (let at = 0; at < 128; at++) {
      if (at & 0x88 || !board[at]) continue;
      const man = men.find((m) => idle.has(m) && m.at === at && m.sort * m.side === board[at]);
      if (man) idle.delete(man);
      else free.push(at);
    }
    for (const at of free) {
      const piece = board[at]!;
      const [side, sort] = [Math.sign(piece) as 1 | -1, Math.abs(piece)];
      const here = spot(at);
      const all = [...idle].filter((m) => m.side === side);
      const near = (list: Man[]) => list.sort((a, b) => a.now.distanceTo(here) - b.now.distanceTo(here))[0];
      const man = all.find((m) => last !== null && to(last) === at && m.at === from(last)) ?? near(all.filter((m) => m.at !== null && m.sort === sort)) ?? near(all.filter((m) => m.sort === sort)) ?? near(all.filter((m) => m.born === PAWN))!;
      idle.delete(man);
      man.at = at;
      man.sort = sort;
    }
    for (const man of idle) {
      man.at = null;
      man.sort = man.born;
    }
    const taken = { 1: 0, [-1]: 0 } as Record<1 | -1, number>;
    // The strongest ones first, so that nobody has to look for them.
    for (const man of [...men].sort((a, b) => b.sort - a.sort)) {
      const goal = man.at === null ? tray(man.side, taken[man.side]++) : spot(man.at);
      if (goal.equals(man.goal) && !atOnce) continue;
      man.was.copy(man.now);
      man.goal.copy(goal);
      man.wait = man.at === null ? 0.16 : 0;
      man.gone = atOnce ? 1 : 0;
      if (atOnce) man.now.copy(goal);
    }
  }

  /** The one somebody has in their hand, and where it is. */
  let held: { man: Man; at: THREE.Vector3 } | null = null;
  const nobody = new THREE.Quaternion();
  const turns = { 1: turnedBy(3.3), [-1]: turnedBy(-0.5) } as const;

  function draw(): void {
    const count = new Map<number, number>();
    men.forEach((man, i) => {
      const n = count.get(man.sort) ?? 0;
      count.set(man.sort, n + 1);
      const { body, tip } = meshes.get(man.sort)!;
      const { x, y, z } = man.now;
      put(body, n, x, y, z, man.sort === KNIGHT ? turns[(man.side * game.side) as 1 | -1] : nobody);
      body.setColorAt(n, COLOURS[man.side]);
      if (tip) {
        put(tip, n, x, y, z);
        tip.setColorAt(n, COLOURS[-man.side as 1 | -1]);
      }
      // The higher something is, the paler and larger its shadow gets.
      const up = y - TOP;
      const wide = (man.sort === PAWN ? 0.038 : 0.046) * (1 + up * 9) * (up > 0.12 ? 0 : 1);
      put(shades, i, x + 0.0025, TOP + 0.0009, z + 0.003, nobody, wide);
    });
    for (const [sort, { body, tip }] of meshes)
      for (const mesh of tip ? [body, tip] : [body]) {
        mesh.count = count.get(sort) ?? 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    shades.instanceMatrix.needsUpdate = true;
  }

  function mark(): void {
    let n = 0;
    const on = (at: number | null, colour: THREE.Color) => {
      if (at === null) return;
      const { x, z } = spot(at);
      put(marks, n, x, TOP + 0.0005, z, nobody, Q);
      marks.setColorAt(n++, colour);
    };
    const { last } = game.shown;
    if (last !== null && here) for (const at of [from(last), to(last)]) on(at, GONE);
    on(game.checked, DANGER);
    on(game.picked, PICKED);
    if (game.over !== null && game.over !== game.picked && (game.goes(game.over).length || game.goes(game.picked ?? -1).some((m) => to(m) === game.over))) on(game.over, OVER);
    marks.count = n;
    n = 0;
    if (game.picked !== null)
      for (const m of new Set(game.goes(game.picked).map(to))) {
        const { x, z } = spot(m);
        // Around somebody who could be taken there is a ring instead.
        put(dots, n++, x, TOP + 0.0007, z, nobody, game.game.board[m] ? Q * 1.7 : Q * 0.8);
      }
    dots.count = n;
    ring.count = game.focus === null ? 0 : 1;
    if (game.focus !== null) {
      const { x, z } = spot(game.focus);
      put(ring, 0, x, TOP + 0.001, z, nobody, Q * 1.06);
    }
    for (const it of [marks, dots, ring]) it.instanceMatrix.needsUpdate = true;
    if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
  }

  let here = false;
  let fresh = true;
  let side = game.side;
  // Somebody has to have a colour once, or the graphics card does not know that there are any.
  marks.setColorAt(0, PICKED);
  settle(true);
  draw();
  mark();
  game.hear(() => {
    settle(casa.still || side !== game.side);
    side = game.side;
    fresh = true;
    casa.next();
  });

  /** Everything that can move is in here. */
  const all = new THREE.Box3(new THREE.Vector3(X - CHESS.wide / 2, TOP - 0.02, Z - CHESS.deep / 2), new THREE.Vector3(X + CHESS.wide / 2, TOP + 0.2, Z + CHESS.deep / 2));
  const place: Place = table(casa, {
    id: 'chess',
    front,
    handle: new THREE.Box3(new THREE.Vector3(X - CHESS.wide / 2, TOP - 0.04, Z - CHESS.deep / 2), new THREE.Vector3(X + CHESS.wide / 2, TOP + 0.1, Z + CHESS.deep / 2)),
    look(tall) {
      const [w, d] = [tall ? Q * 4 + 0.03 : Q * 4 + 0.135, Q * 4 + 0.035];
      return {
        points: [[-w, 0, -d], [w, 0, -d], [w, 0, d], [-w, 0, d], [-w * 0.7, 0.09, -d + 0.02], [w * 0.7, 0.09, -d + 0.02]].map(([x, y, z]) => new THREE.Vector3(X + x!, TOP + y!, Z + z!)),
        turn: 0, nod: tall ? 1.0 : 0.86, lens: 0.3,
      };
    },
    here(on) {
      here = on;
      fresh = true;
      if (on) return game.arrive();
      game.pick(null);
      game.depart();
    },
    update(_, dt) {
      let moves = false;
      for (const man of men) {
        if (held?.man === man) {
          if (man.now.distanceToSquared(held.at) > 1e-8) {
            man.now.lerp(held.at, 1 - Math.exp(-dt * 26));
            moves = true;
          }
          continue;
        }
        if (man.gone >= 1) continue;
        moves = true;
        if ((man.wait -= dt) > 0) continue;
        const far = man.was.distanceTo(man.goal);
        man.gone = Math.min(1, man.gone + dt / (LONG * Math.min(1.3, 0.62 + far * 1.2)));
        const t = ease(man.gone);
        man.now.lerpVectors(man.was, man.goal, t);
        man.now.y += Math.sin(t * Math.PI) * (man.at === null || man.sort === KNIGHT ? 0.075 : 0.02);
        if (man.gone === 1 && here) sound('wood', man.at === null ? 0.35 : 0.8);
      }
      if (!moves && !fresh) return false;
      fresh = false;
      draw();
      mark();
      return all;
    },
  });

  /* For whoever plays with a finger or a mouse. */
  const layer = layerOf(casa, 'chess');
  const where = pointer(casa, () => place, new THREE.Vector3(X, TOP, Z));
  const squareAt = (e: PointerEvent): number | null => {
    const p = where(e);
    if (!p) return null;
    const [a, b] = [Math.floor(((p.x - X) / Q) * game.side + 4), Math.floor(((Z - p.z) / Q) * game.side + 4)];
    return a >= 0 && a < 8 && b >= 0 && b < 8 ? b * 16 + a : null;
  };
  let [began, was]: [number | null, number | null] = [null, null];
  layer.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    open();
    const at = squareAt(e);
    began = at;
    was = game.picked;
    if (at !== null && game.game.board[at]! * game.side > 0 && game.mine) {
      layer.setPointerCapture(e.pointerId);
      if (at !== game.picked) game.pick(at);
    }
  });
  layer.addEventListener('pointermove', (e) => {
    const at = squareAt(e);
    if (began !== null && e.buttons && game.picked === began && (held || at !== began)) {
      const man = held?.man ?? men.find((m) => m.at === began);
      const p = where(e);
      // It is held at the top, so it stands a little below the finger.
      if (man && p) held = { man, at: new THREE.Vector3(Math.max(X - 0.4, Math.min(X + 0.4, p.x)), TOP + 0.03, Math.max(Z - 0.29, Math.min(Z + 0.29, p.z))) };
      casa.next();
    }
    game.point(e.pointerType === 'mouse' || held ? at : null);
    layer.style.cursor = held ? 'grabbing' : at !== null && (game.goes(at).length || (game.picked !== null && game.goes(game.picked).some((m) => to(m) === at))) ? 'pointer' : '';
  });
  const release = (e: PointerEvent) => {
    const at = e.type === 'pointerup' ? squareAt(e) : null;
    if (held) {
      const { man } = held;
      held = null;
      man.was.copy(man.now);
      man.gone = 0;
      man.wait = 0;
      if (at === null || at === began || !game.put(began!, at)) game.pick(at === began ? began : null);
    } else if (at !== null && at === began) {
      // A touch picks something up, puts it down, or lets go of it.
      if (was !== null && was !== at && game.put(was, at)) game.point(null);
      else if (was === at) game.pick(null);
      else if (game.picked !== at) game.pick(at);
    }
    began = null;
    casa.next();
  };
  layer.addEventListener('pointerup', release);
  layer.addEventListener('pointercancel', release);
  layer.addEventListener('pointerleave', () => game.point(null));
  return place;
}

const COLOURS = { 1: new THREE.Color(WOODS[1]), [-1]: new THREE.Color(WOODS[-1]) } as const;
const [GONE, PICKED, OVER, DANGER] = ['#d8a43a', '#f0c860', '#fff2cc', '#d03a1c'].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
const turnedBy = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);

const soft = () => lettering(64, 64, (g) => {
  g.filter = 'blur(2px)';
  g.fillStyle = '#ffffff';
  g.fillRect(3, 3, 58, 58);
});
const dot = () => lettering(128, 128, (g) => {
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 64, 25, 0, 7);
  g.fill();
});
const frame = () => lettering(128, 128, (g) => {
  g.strokeStyle = '#ffffff';
  g.lineWidth = 9;
  g.strokeRect(8, 8, 112, 112);
});
