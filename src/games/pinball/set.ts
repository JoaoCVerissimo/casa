import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import type { Casa } from '../../casa/casa';
import { Parts } from '../../casa/parts';
import type { Vec } from '../../casa/plan';
import type { Place } from '../../casa/room';
import { ball as sphere, bent, rod, sawn, turned } from '../../casa/shapes';
import { lettering } from '../../casa/shell';
import type { Skin, SkinName } from '../../casa/skins';
import { FLAT, Front, NONE, put } from '../front';
import { BACKGLASS, DARK, MACHINE, onBoard, PANEL } from '../plan';
import { open } from '../sounds';
import { made, probe } from '../stuff';
import { layerOf, table } from '../table';
import { card, field, glass, LAMPS, Numbers } from './art';
import { APRON, ARCH, BANKS, BUMPERS, DIVIDERS, GATE, GUIDES, LANE, NOOK, POSTS, SIZE, SLINGS, SPINNER, STAR, START, TARGETS, TRACK, VIEW } from './board';
import { R, type Point, type Wall } from './physics';
import { play } from './play';

const RUBBER: Skin = { colour: '#e9dfca', grain: 'mottled', depth: 0.05, gloss: 0.3 };
const REDS: Skin = { colour: '#b4281a', grain: 'mottled', depth: 0.05, gloss: 0.6 };
const IVORY: Skin = { colour: '#efe3c6', grain: 'mottled', depth: 0.05, gloss: 0.7 };
/** Steel without any scratches. On something this thin, they would only flicker. */
const STEEL: Skin = { colour: '#c4c8cf', grain: 'mottled', depth: 0, gloss: 0.9 };
/** How much light there is in it: from the west and the east, from below and above, and from the north and the south. */
const LAMPS_INSIDE = [0.24, 0.24, 0.1, 0.4, 0.2, 0.3] as const;
/** How much of a phone belongs to it. The same number is in `style.css`. */
const SHARE = 0.76;

/** The pinball machine: whatever is under its glass, and behind it. */
export function pinball(casa: Casa, renderer: THREE.WebGLRenderer): Place {
  const game = play();
  const front = new Front(renderer);
  const { x: X, z: Z, low, slope } = MACHINE;
  /** On the board, across is x, up the board is -z, and y is how far above it. */
  const board = new THREE.Group();
  board.position.set(X - SIZE.wide / 2, low, Z);
  board.rotation.x = slope;
  front.scene.add(board);
  const at = ([x, y]: Point, high = 0): Vec => [x, high, -y];
  // It has small lamps of its own under the glass, all along its sides. Like the one over the billiard table, they are always on.
  const lit = probe('pinball').map((side, i) => side.map((v, k) => (k === 4 ? v + LAMPS_INSIDE[i]! : v)));
  const stuff = made({ lit });

  // The bar in front is in the room already, but what is behind it must not be seen.
  const nothing = made({ more: { colorWrite: false } });
  const [wide, up] = [SIZE.wide + MACHINE.wall * 2 + 0.03, low + MACHINE.glass + 0.006];
  const bar = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.3, 0.05).translate(X, up - 0.15, Z + 0.029), nothing);
  bar.renderOrder = -5;
  front.scene.add(bar);

  /* What never moves. */
  const parts = new Parts();
  const add = (g: THREE.BufferGeometry, skin: Skin | SkinName, along: 0 | 1 | 2 = 1) => parts.add(g, skin, along);
  /** A board on its edge, from one point to another. */
  const wall = (a: Point, b: Point, thick: number, high: number, skin: Skin | SkinName, from = 0) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    add(new THREE.BoxGeometry(long + thick * 0.6, high, thick).rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, from + high / 2, -(a[1] + b[1]) / 2), skin, 0);
  };
  const post = ([x, y]: Point, r = 0.0045, high = 0.024) => {
    add(turned([[r * 0.7, 0], [r * 0.7, 0.008], [r, 0.009], [r, 0.017], [r * 0.7, 0.018], [r * 0.7, high], [0, high + 0.001]], 12).translate(x, 0, -y), IVORY);
    add(new THREE.TorusGeometry(r, 0.0024, 6, 14).rotateX(Math.PI / 2).translate(x, 0.013, -y), RUBBER);
  };
  const flat = (points: Point[], high: number, from: number, bevel = 0.0012) => sawn(points.map(([x, y]) => [x, y]), high, bevel).rotateX(-Math.PI / 2).translate(0, from + high / 2, 0);

  // Wood in both upper corners, sawn out along the arch.
  for (const s of [0, 1]) {
    const round = Array.from({ length: 17 }, (_, i): Point => {
      const a = (Math.PI / 2) * (i / 16) + (s ? 0 : Math.PI / 2);
      return [ARCH.x + ARCH.r * Math.cos(a), ARCH.y + ARCH.r * Math.sin(a)];
    });
    add(flat([...round, s ? [SIZE.wide, SIZE.long] : [0, SIZE.long]], 0.03, 0, 0), PANEL, 0);
  }
  // A steel band along the arch.
  add(bent(Array.from({ length: 25 }, (_, i): Vec => {
    const a = (Math.PI * i) / 24;
    return at([ARCH.x + (ARCH.r - 0.003) * Math.cos(a), ARCH.y + (ARCH.r - 0.003) * Math.sin(a)], 0.024);
  }), 0.003, 60, 8), STEEL);
  wall([LANE, 0.03], [LANE, 0.775], 0.006, 0.028, PANEL);
  add(rod(at([LANE, 0.028], 0.029), at([LANE, 0.777], 0.029), 0.0026, 8), 'brass');
  // The two covers at the bottom.
  for (const { from, to } of APRON) {
    const s = from[0] ? 1 : 0;
    add(flat([from, to, [to[0], -0.01], [s ? LANE : 0, -0.01]], 0.006, 0.03), DARK, 0);
    wall(from, to, 0.004, 0.032, STEEL);
  }
  for (const { from, to } of GUIDES) {
    add(rod(at(from, 0.012), at(to, 0.012), 0.0026, 8), STEEL);
    add(rod(at(to, 0), at(to, 0.0135), 0.0026, 8), STEEL);
  }
  for (const [a, b, c] of SLINGS) {
    for (const p of [a, b, c]) post(p, 0.0042, 0.02);
    for (const [p, q] of [[a, b], [b, c], [a, c]] as const) add(rod(at(p, 0.013), at(q, 0.013), 0.0036, 8), p === a && q === c ? REDS : RUBBER);
    const mid: Point = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    const inside = [a, b, c].map(([x, y]): Point => [x + (mid[0] - x) * 0.1, y + (mid[1] - y) * 0.1]);
    add(flat(inside, 0.002, 0.021, 0), IVORY);
    add(flat(inside.map(([x, y]): Point => [x + (mid[0] - x) * 0.3, y + (mid[1] - y) * 0.3]), 0.001, 0.0228, 0), REDS);
  }
  for (const { from, to } of DIVIDERS) {
    wall(from, to, 0.007, 0.02, PANEL);
    post(from, 0.0048, 0.021);
    post(to, 0.0048, 0.021);
  }
  for (const { from, to } of BANKS) wall(from, to, 0.004, 0.022, DARK);
  for (const { from, to } of NOOK) {
    post(from, 0.004);
    post(to, 0.004);
    add(rod(at(from, 0.013), at(to, 0.013), 0.0036, 8), RUBBER);
  }
  add(rod(at(TRACK.from, 0.016), at(TRACK.to, 0.016), 0.003, 8), STEEL);
  for (const p of [TRACK.from, TRACK.to]) add(rod(at(p), at(p, 0.0175), 0.003, 8), STEEL);
  for (const { at: p } of POSTS) post(p);
  add(new THREE.TorusGeometry(VIEW.r + 0.002, 0.0018, 8, 30).rotateX(Math.PI / 2).translate(...at(VIEW.at, 0.001)), 'brass');
  add(turned([[STAR.r * 0.72, 0], [STAR.r * 0.7, 0.0026], [STAR.r * 0.5, 0.0036], [0, 0.004]], 22).translate(...at(STAR.at)), IVORY);
  // What the hills stand on.
  for (const { at: p, r } of BUMPERS) {
    add(turned([[r * 0.96, 0], [r * 0.92, 0.004], [r * 0.6, 0.006], [r * 0.56, 0.03]], 26).translate(...at(p)), IVORY);
    add(turned([[r * 1.16, 0.031], [r * 1.18, 0.033], [r * 1.05, 0.037], [r * 0.62, 0.0425], [0, 0.0445]], 34).translate(...at(p)), REDS);
    add(turned([[r * 0.8, 0.0398], [r * 0.6, 0.043], [0, 0.0452]], 30).translate(...at(p)), IVORY);
  }
  // The spinner hangs on this.
  const [sx, sy] = SPINNER.at;
  for (const s of [-1, 1]) add(rod([sx + (s * SPINNER.wide) / 2, 0, -sy], [sx + (s * SPINNER.wide) / 2, 0.034, -sy], 0.0018, 7), STEEL);
  board.add(parts.mesh(stuff));

  const plain = new THREE.Mesh(new THREE.PlaneGeometry(SIZE.wide, SIZE.long).rotateX(-Math.PI / 2).translate(SIZE.wide / 2, 0, -SIZE.long / 2), made({ map: field(), colour: '#f4efe4', skin: { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.75 }, lit }));
  board.add(plain);
  APRON.forEach(({ from }, i) => {
    const it = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.051).rotateX(-Math.PI / 2), made({ map: card(i as 0 | 1), skin: { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.2 }, lit }));
    it.position.set(from[0] ? LANE - 0.05 : 0.05, 0.0368, -0.042);
    board.add(it);
  });

  /* What moves. */
  const flippers = game.board.flippers.map((f) => {
    const [a, b] = f.thick;
    const outline = [...Array.from({ length: 13 }, (_, i): Point => [Math.cos(Math.PI / 2 + (i / 12) * Math.PI) * a, Math.sin(Math.PI / 2 + (i / 12) * Math.PI) * a]), ...Array.from({ length: 13 }, (_, i): Point => [f.long + Math.cos(-Math.PI / 2 + (i / 12) * Math.PI) * b, Math.sin(-Math.PI / 2 + (i / 12) * Math.PI) * b])];
    const inner = outline.map(([x, y]): Point => [x * 0.955 + f.long * 0.0225, y * 0.68]);
    const it = new Parts().add(flat(outline, 0.012, 0.006), REDS).add(flat(inner, 0.021, 0.003), IVORY).add(turned([[a * 0.5, 0.0238], [a * 0.44, 0.0262], [0, 0.0268]], 16), 'brass').mesh(stuff);
    it.position.set(...at(f.at));
    board.add(it);
    return it;
  });
  const steel = new THREE.Mesh(sphere(R, casa.small ? 20 : 32, casa.small ? 14 : 22), made({ skin: { colour: '#d9dbe0', grain: 'mottled', depth: 0, gloss: 1 }, lit }));
  board.add(steel);
  /** Two small lights on it, or nobody could see how fast it is. */
  const spark = new THREE.Mesh(sphere(R * 0.24, 10, 8), new Bright({ color: '#fff6e0' }));
  board.add(spark);
  const shade = new THREE.Mesh(FLAT, new Bright({ color: '#050302', map: glowing(0.2), transparent: true, opacity: 0.6, depthWrite: false }));
  shade.renderOrder = 1;
  board.add(shade);

  const targets = TARGETS.map(({ x, y, high, out }) => {
    const it = new Parts().box([-0.0016, 0.002, -high / 2], [0.0016, 0.027, high / 2], REDS).box([out * 0.0016 - 0.0004, 0.006, -high * 0.36], [out * 0.0016 + 0.0004, 0.023, high * 0.36], IVORY).mesh(stuff);
    it.position.set(...at([x, y]));
    board.add(it);
    return { it, out, x };
  });
  const gate = new Parts().add(rod([0, 0, 0], [Math.hypot(GATE.to[0] - GATE.from[0], GATE.to[1] - GATE.from[1]), 0, 0], 0.0016, 7), STEEL).mesh(stuff);
  gate.position.set(...at(GATE.from, 0.017));
  gate.rotation.y = Math.atan2(GATE.to[1] - GATE.from[1], GATE.to[0] - GATE.from[0]);
  board.add(gate);
  const spinner = new Parts().box([-SPINNER.wide / 2 + 0.003, -0.013, -0.0008], [SPINNER.wide / 2 - 0.003, 0.013, 0.0008], IVORY).box([-SPINNER.wide / 2 + 0.008, -0.009, -0.0012], [SPINNER.wide / 2 - 0.008, 0.009, 0.0012], REDS).mesh(stuff);
  spinner.position.set(...at(SPINNER.at, 0.024));
  board.add(spinner);

  /** The plunger, from its tip next to the ball to the knob outside. */
  const plunger = new Parts()
    .add(rod([0, 0, 0], [0, 0, 0.004], 0.0068, 12), RUBBER)
    .add(rod([0, 0, 0.004], [0, 0, 0.16], 0.0034, 10), STEEL)
    .add(turned([[0.0036, 0], [0.012, 0.004], [0.0145, 0.012], [0.012, 0.021], [0, 0.0245]], 20).rotateX(Math.PI / 2).translate(0, 0, 0.152), { colour: '#1d1512', grain: 'mottled', depth: 0, gloss: 0.8 })
    .mesh(stuff);
  front.scene.add(plunger);
  const knob = onBoard(START[0], START[1] - R - 0.006, 0.0135);

  /* The lights. They add to what is printed under them, so black means off. */
  const shine = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const lamps = new THREE.InstancedMesh(FLAT, new Bright({ map: glowing(0.62), ...shine }), LAMPS.length);
  LAMPS.forEach(({ at: p, r }, i) => put(lamps, i, ...at(p, 0.0006), NONE, r * 3.1));
  const caps = new THREE.InstancedMesh(FLAT, new Bright({ map: glowing(0.5), ...shine }), BUMPERS.length + 1);
  BUMPERS.forEach(({ at: p, r }, i) => put(caps, i, ...at(p, 0.046), NONE, r * 4));
  put(caps, BUMPERS.length, ...at(STAR.at, 0.0045), NONE, STAR.r * 3.4);
  for (const it of [lamps, caps]) {
    it.frustumCulled = false;
    it.renderOrder = 2;
    board.add(it);
  }

  /* The glass at the back, and the numbers on it. */
  const numbers = new Numbers();
  const picture = new Bright({ map: glass() });
  const said = new Bright({ map: numbers.map });
  const { x: gx, y: gy, z: gz, wide: gw, high: gh } = BACKGLASS;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), picture);
  pane.position.set(gx, gy, gz - 0.012);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh * 0.162), said);
  strip.position.set(gx, gy - gh / 2 + gh * 0.081, gz - 0.0112);
  front.scene.add(pane, strip);

  const colour = new THREE.Color();
  let turn = 0;
  let speed = 0;
  function draw(dt: number): void {
    const { score, hits, board: { ball, flippers: both } } = game;
    both.forEach((f, i) => (flippers[i]!.rotation.y = f.angle));
    steel.visible = spark.visible = shade.visible = !!ball && ball.y > -0.03;
    if (ball) {
      const sunk = Math.hypot(ball.x - VIEW.at[0], ball.y - VIEW.at[1]) < 0.002 ? 0.008 : 0;
      steel.position.set(ball.x, R - sunk, -ball.y);
      spark.position.set(ball.x - R * 0.28, R * 1.8 - sunk, -ball.y - R * 0.2);
      shade.position.set(ball.x + 0.002, 0.0009, -ball.y + 0.003);
      shade.scale.setScalar(R * 3.5);
    }
    const passes = !!ball && Math.hypot(ball.x - (GATE.from[0] + GATE.to[0]) / 2, ball.y - (GATE.from[1] + GATE.to[1]) / 2) < 0.03;
    gate.position.y = passes ? 0.031 : 0.017;
    targets.forEach(({ it, out, x }, i) => {
      const ago = hits.get(`letter ${i}`);
      it.position.x = x - (ago === undefined || ago > 0.12 ? 0 : out * 0.003);
    });
    if (hits.get('spinner') === 0) speed = 46;
    speed *= Math.exp(-dt * 2.4);
    if (speed < 1.5) {
      speed = 0;
      turn += (Math.round(turn / Math.PI) * Math.PI - turn) * Math.min(1, dt * 9);
    }
    turn += speed * dt;
    spinner.rotation.x = turn;

    const tilt = score.tilt;
    const light = (it: THREE.InstancedMesh, i: number, id: string, hex: string, on: boolean, power = 1) => {
      const ago = hits.get(id);
      const flash = ago === undefined || casa.still ? 0 : Math.max(0, 1 - ago / 0.28);
      it.setColorAt(i, colour.set(hex).multiplyScalar(tilt ? 0 : Math.max(on ? power : 0, flash * 0.9)));
    };
    LAMPS.forEach(({ id, colour: hex }, i) => {
      const [what, n] = id.split(' ');
      // Not too bright, or nobody can read what is printed there.
      light(lamps, i, id, hex, what === 'letter' ? score.letters[Number(n)]! : what === 'lane' ? score.lanes[Number(n)]! : what === 'times' ? score.times === Number(n) : score.again, 0.5);
    });
    BUMPERS.forEach(({ id }, i) => light(caps, i, id, '#ffab3d', score.lit, 0.62));
    light(caps, BUMPERS.length, 'star', '#ffd76a', score.lit, 0.6);
    for (const it of [lamps, caps]) if (it.instanceColor) it.instanceColor.needsUpdate = true;

    numbers.show(score.points, score.tilt ? 'TILT' : score.over ? 'GAME OVER' : score.ball ? `BALL ${score.ball}` : 'PLAY');
    const out = Math.max(0, game.pull) * 0.055;
    // The ball only leaves once somebody has let go of it, and the tip is always right behind it.
    plunger.position.set(knob[0], knob[1] - out * Math.sin(slope), knob[2] + out * Math.cos(slope));
    plunger.rotation.x = slope;
  }

  let fresh = true;
  let here = false;
  game.hear(() => {
    fresh = true;
    casa.next();
  });
  draw(0);

  const half = SIZE.wide / 2;
  const box = new THREE.Box3(new THREE.Vector3(X - half - 0.03, low - 0.1, gz - 0.05), new THREE.Vector3(X + half + 0.03, gy + gh / 2, Z + 0.3));
  const place: Place = table(casa, {
    id: 'pinball',
    front,
    share: SHARE,
    handle: new THREE.Box3(new THREE.Vector3(X - half - 0.06, 0.5, gz - 0.2), new THREE.Vector3(X + half + 0.06, gy + gh / 2 + 0.06, Z + 0.06)),
    look(tall) {
      const e = half + 0.02;
      return {
        points: [onBoard(-0.02, -0.03, 0.05), onBoard(SIZE.wide + 0.02, -0.03, 0.05), [X - e, gy - gh / 2 + gh * 0.17, gz], [X + e, gy - gh / 2 + gh * 0.17, gz]].map((p) => new THREE.Vector3(...(p as Vec))),
        turn: 0, nod: tall ? 0.86 : 0.78, lens: 0.42,
      };
    },
    here(on) {
      here = on;
      if (!on) game.rest();
      fresh = true;
    },
    update(_, dt) {
      const moves = (here && game.run(dt)) || speed > 0 || Math.abs(turn - Math.round(turn / Math.PI) * Math.PI) > 0.01;
      if (!moves && !fresh) return false;
      fresh = false;
      draw(dt);
      return box;
    },
  });

  /* For whoever plays with fingers: each half of the window is a button, and as long as the ball waits, all of it pulls the plunger. */
  const layer = layerOf(casa, 'pinball');
  const hands = new Map<number, 'plunger' | 0 | 1>();
  layer.addEventListener('pointerdown', (e) => {
    if (e.button || !(game.on || game.idle)) return;
    open();
    if (!game.on) return game.fresh();
    layer.setPointerCapture(e.pointerId);
    if (game.served) {
      hands.set(e.pointerId, 'plunger');
      game.plunge(true);
    } else {
      // The middle of the machine, which is not always the middle of the window.
      const middle = casa.stacked ? casa.width / 2 : (casa.width - layer.parentElement!.querySelector<HTMLElement>('.sheet')!.offsetWidth) / 2;
      const side = e.clientX < middle ? 0 : 1;
      hands.set(e.pointerId, side);
      game.flip(side, true);
    }
    casa.next();
  });
  const release = (e: PointerEvent) => {
    const what = hands.get(e.pointerId);
    hands.delete(e.pointerId);
    if (what === 'plunger') game.plunge(false);
    // Two fingers may hold the same one.
    else if (what !== undefined && ![...hands.values()].includes(what)) game.flip(what, false);
    casa.next();
  };
  layer.addEventListener('pointerup', release);
  layer.addEventListener('pointercancel', release);
  return place;
}

/** Light that is even up to a point, and fades from there. */
const glowing = (even: number) => lettering(64, 64, (g) => {
  const it = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [t, a] of [[0, 1], [even, 0.86], [even + (1 - even) * 0.3, 0.3], [even + (1 - even) * 0.65, 0.08], [1, 0]] as const) it.addColorStop(t, `rgb(255 255 255 / ${a})`);
  g.fillStyle = it;
  g.fillRect(0, 0, 64, 64);
});
