import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import type { Casa } from '../../casa/casa';
import { Parts } from '../../casa/parts';
import type { Place } from '../../casa/room';
import { rod } from '../../casa/shapes';
import { lettering } from '../../casa/shell';
import { FLAT, Front, NONE, put } from '../front';
import { BANK, HIDES, LAMP, TABLE } from '../plan';
import { open } from '../sounds';
import { made, probe } from '../stuff';
import { layerOf, pointer, table } from '../table';
import { match } from './match';
import { aimed, BALL, BED, POCKETS } from './physics';

const { x: X, z: Z, bed: Y } = TABLE;
/** The colours everybody knows them by. From nine on, only the middle has the colour. */
const COLOURS = ['#f3ead2', '#e8a51c', '#1c3f96', '#c22a1a', '#4c2573', '#dd5c14', '#1a6a3a', '#7a1f1c', '#17130f'] as const;
/** From the middle of the table to the room. What is far away on the table is far away in the room as well. */
const at = (x: number, y: number, high = 0) => [X + x, Y + high, Z - y] as const;

/** The billiard table while somebody plays. `lamp` goes up, because nobody can see anything from above it. */
export function pool(casa: Casa, renderer: THREE.WebGLRenderer, lamp: THREE.Object3D): Place {
  const game = match();
  const front = new Front(renderer);

  // The wood and the cushions are in the room already, but what is behind them must not be seen.
  const nothing = made({ more: { colorWrite: false } });
  for (const g of HIDES) {
    const it = new THREE.Mesh(g, nothing);
    it.renderOrder = -1;
    front.scene.add(it);
  }

  const shape = new THREE.SphereGeometry(BALL, casa.small ? 24 : 36, casa.small ? 16 : 24);
  const balls = front.many(shape, made({ map: painted(), tiles: true, colour: '#8f8a84', skin: { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.95 }, lit: probe('pool') }), 16);
  shape.setAttribute('tile', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: 16 }, (_, i) => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 4, 1 / 4, 1 / 4]).flat()), 4));
  const shades = front.shades(16, 0.66);

  const turns = Array.from({ length: 16 }, (_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2 + Math.sin(i * 7) * 0.5, i * 2.1, Math.sin(i * 3) * 0.6, 'YXZ')));
  const spin = new THREE.Quaternion();
  const axis = new THREE.Vector3();

  /* The cue. It lies along x, with its tip where everything begins. */
  const cue = new THREE.Group();
  const parts = new Parts();
  parts.add(rod([-0.004, 0, 0], [0, 0, 0], 0.0062, 14, 0.0058), { colour: '#3f6f8c', grain: 'mottled', depth: 0, gloss: 0.1 });
  parts.add(rod([-0.024, 0, 0], [-0.004, 0, 0], 0.0064, 14, 0.0062), { colour: '#efe4cb', grain: 'mottled', depth: 0, gloss: 0.6 });
  parts.add(rod([-0.78, 0, 0], [-0.024, 0, 0], 0.0112, 14, 0.0064, 8), { colour: '#d3a566', grain: 'straight', depth: 0.3, gloss: 0.6 }, 0);
  parts.add(rod([-0.8, 0, 0], [-0.78, 0, 0], 0.0118, 14, 0.0115), 'brass');
  parts.add(rod([-1.12, 0, 0], [-0.8, 0, 0], 0.0142, 14, 0.0118, 4), { colour: '#5b2415', grain: 'straight', depth: 0.4, gloss: 0.7 }, 0);
  parts.add(rod([-1.42, 0, 0], [-1.12, 0, 0], 0.016, 14, 0.0142, 4), { colour: '#1e1512', grain: 'leather', depth: 0.2, gloss: 0.3 }, 0);
  parts.add(rod([-1.44, 0, 0], [-1.42, 0, 0], 0.0145, 14, 0.016), 'brass');
  cue.add(parts.mesh(made({ lit: probe('pool') })));
  front.scene.add(cue);

  /* Where the white one would go. */
  const chalk = (opacity: number, map: THREE.Texture | null = null) => new Bright({ color: '#fbf6e6', map, transparent: true, opacity, depthWrite: false });
  const lines = front.many(FLAT, chalk(0.5), 3, 1);
  const ring = front.many(FLAT, chalk(0.75, circle()), 1, 1);
  const flat = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);

  /** A straight line on the cloth. */
  const line = (i: number, x: number, y: number, way: number, long: number, wide = 0.0035) => {
    const [a, b, c] = at(x + (Math.cos(way) * long) / 2, y + (Math.sin(way) * long) / 2, 0.0012);
    put(lines, i, a, b, c, flat.setFromAxisAngle(UP, way), Math.max(0, long), 1, wide);
  };

  function draw(): void {
    let n = 0;
    const falling = new Map(game.falls.map((f) => [f.ball.id, f]));
    for (const b of game.balls) {
      const fall = falling.get(b.id);
      if (b.gone && !fall) {
        put(balls, b.id, 0, -9, 0, NONE, 0);
        continue;
      }
      let [x, y, down] = [b.x, b.y, 0];
      if (fall) {
        const [px, py] = POCKETS[fall.pocket]!.at;
        const t = Math.min(1, fall.for / 0.12);
        [x, y] = [x + (px - x) * t, y + (py - y) * t];
        down = fall.for * fall.for * 2.2 + t * 0.012;
      }
      const [a, high, c] = at(x, y, BALL - down);
      put(balls, b.id, a, high, c, turns[b.id]);
      if (!down) put(shades, n++, a, Y + 0.0006, c, NONE, BALL * 3.1);
    }
    shades.count = n;
    balls.instanceMatrix.needsUpdate = shades.instanceMatrix.needsUpdate = true;

    const plays = here && !game.over && game.stage !== 'roll';
    cue.visible = lines.visible = ring.visible = plays;
    if (!plays) return;
    const { white, way, side, high, drawn, stage } = game;
    const meets = stage === 'meet';
    // It comes from a little above, or it would touch the wood.
    const tilt = 0.075;
    const away = BALL + (meets ? 0 : 0.012 + drawn * 0.24);
    const across = side * BALL * 0.5;
    const [x, y, z] = at(white.x - Math.cos(way) * away + Math.sin(way) * across, white.y - Math.sin(way) * away - Math.cos(way) * across, BALL + high * BALL * 0.5 + away * tilt);
    cue.position.set(x, y, z);
    cue.rotation.set(0, way, -tilt, 'YZX');

    const to = aimed(game.balls, way);
    const far = Math.hypot(to.x - white.x, to.y - white.y);
    line(0, white.x + Math.cos(way) * BALL, white.y + Math.sin(way) * BALL, way, far - BALL * 2);
    const [a, , c] = at(to.x, to.y);
    put(ring, 0, a, Y + 0.0013, c, NONE, BALL * 2);
    let many = 1;
    if (to.on) {
      // The other one goes straight away from where it is touched. Only a short piece of that, the rest is up to them.
      const goes = Math.atan2(to.on.y - to.y, to.on.x - to.x);
      const cut = Math.cos(goes - way);
      line(1, to.on.x + Math.cos(goes) * BALL, to.on.y + Math.sin(goes) * BALL, goes, 0.05 + cut * 0.16, 0.0045);
      const slides = goes + (Math.sin(way - goes) > 0 ? 1 : -1) * (Math.PI / 2);
      line(2, to.x + Math.cos(slides) * BALL, to.y + Math.sin(slides) * BALL, slides, Math.sqrt(1 - cut * cut) * 0.13, 0.0025);
      many = 3;
    }
    lines.count = many;
    lines.instanceMatrix.needsUpdate = ring.instanceMatrix.needsUpdate = true;
  }

  let here = false;
  let fresh = true;
  game.hear(() => {
    fresh = true;
    casa.next();
  });
  draw();

  const [L, W] = [BED.long / 2 + BANK, BED.wide / 2 + BANK];
  /** Whatever moves stays above the table, apart from the end of the cue. */
  const all = new THREE.Box3(new THREE.Vector3(X - L - 1.1, Y - 0.05, Z - W - 1.1), new THREE.Vector3(X + L + 1.1, Y + 0.2, Z + W + 1.1));
  const low = lamp.position.y;
  let up = -1;
  const place: Place = table(casa, {
    id: 'pool',
    front,
    handle: new THREE.Box3(new THREE.Vector3(X - L, Y - 0.24, Z - W), new THREE.Vector3(X + L, Y + 0.09, Z + W)),
    look(tall) {
      return {
        points: [[-L, -W], [L, -W], [L, W], [-L, W]].map(([x, z]) => new THREE.Vector3(X + x!, Y + 0.04, Z + z!)),
        turn: tall ? Math.PI / 2 : 0,
        nod: tall ? 1.2 : 1.02,
        lens: 0.62,
      };
    },
    here(on) {
      here = on;
      if (!on) game.rest();
      fresh = true;
    },
    update(_, dt, share) {
      if (share !== up) {
        up = share;
        lamp.position.y = low + share * (4.2 - LAMP.y);
        fresh = true;
      }
      const moves = game.run(dt);
      if (!moves && !fresh) return false;
      fresh = false;
      for (const b of game.balls) {
        const fast = Math.hypot(b.wx, b.wy, b.wz);
        if (fast < 1e-4) continue;
        spin.setFromAxisAngle(axis.set(b.wx / fast, b.wz / fast, -b.wy / fast), fast * dt);
        turns[b.id]!.premultiply(spin).normalize();
      }
      draw();
      return all;
    },
  });

  /* For whoever plays with a mouse or a finger. */
  const layer = layerOf(casa, 'pool');
  const where = pointer(casa, () => place, new THREE.Vector3(X, Y + BALL, Z));
  const aim = (e: PointerEvent) => {
    const p = where(e);
    if (!p || !game.free) return;
    const [dx, dy] = [p.x - X - game.white.x, Z - p.z - game.white.y];
    // Right on top of the ball, a hair to the left would be the other end of the room.
    if (Math.hypot(dx, dy) > BALL * 1.5) game.aim(Math.atan2(dy, dx));
  };
  let since = 0;
  layer.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' ? !e.buttons : e.buttons) aim(e);
  });
  layer.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    open();
    layer.setPointerCapture(e.pointerId);
    aim(e);
    // With a finger, this only aims. There is a button for the rest.
    if (e.pointerType !== 'mouse') return;
    since = e.timeStamp;
    game.draw();
  });
  layer.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse' || game.stage !== 'draw') return;
    // A short click was not meant as a shot.
    if (e.timeStamp - since < 140) game.rest();
    else game.shoot();
  });
  layer.addEventListener('pointercancel', () => game.rest());
  return place;
}

/** All sixteen, next to each other. Each picture goes once around a ball. */
const painted = () => lettering(1024, 512, (g) => {
  for (let i = 0; i < 16; i++) {
    const [x, y] = [(i % 4) * 256, Math.floor(i / 4) * 128];
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, 256, 128);
    g.clip();
    g.fillStyle = COLOURS[i > 8 ? 0 : i]!;
    g.fillRect(0, 0, 256, 128);
    if (i > 8) {
      g.fillStyle = COLOURS[i - 8]!;
      g.fillRect(0, 34, 256, 60);
    }
    if (i) for (const u of [64, 192]) {
      g.fillStyle = '#f3ead2';
      g.beginPath();
      g.arc(u, 64, 22, 0, 7);
      g.fill();
      g.fillStyle = '#17130f';
      g.font = `700 ${i > 9 ? 23 : 27}px "Besley Variable"`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillText(String(i), u, 73);
      // Nobody could tell a six from a nine otherwise.
      if (i === 6 || i === 9) g.fillRect(u - 8, 76, 16, 2.5);
    }
    g.restore();
  }
});
const circle = () => lettering(128, 128, (g) => {
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(64, 64, 58, 0, 7);
  g.stroke();
});
