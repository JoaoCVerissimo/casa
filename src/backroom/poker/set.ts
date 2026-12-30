import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import type { Casa } from '../../casa/casa';
import { h } from '../../casa/dom';
import { ease } from '../../casa/gadget';
import type { Place } from '../../casa/room';
import { fitted, seenAt } from '../../games/fit';
import { FLAT, Front, NONE, put } from '../../games/front';
import { ACROSS, back, DOWN, faces } from '../../games/patience/faces';
import { frame, sheet, soft } from '../../games/patience/paper';
import { sound } from '../../games/sounds';
import { plain } from '../../lib/numbers';
import { LIFT } from '../backroom';
import { pickUp, putDown } from '../desk';
import { chipFaces } from '../patterns';
import { ROOM } from '../plan';
import { made, probe } from '../stuff';
import { piles, WORTH } from './chips';
import { TURN, type Said } from './game';
import { host } from './host';
import { CARD, CHIP, DECK, PAIR, PILES, POT, reach, seats, seen, SPOTS, TABLE, type Size, type Spot } from './layout';
import type { State } from './wire';

const { x: X, z: Z, top: TOP } = TABLE;
/** How much of a narrow window belongs to the table. The same number is in `style.css`. */
const SHARE = 0.54;
/** How long a card and a few chips are on their way, and how far apart they set out, in seconds. */
const [LONG, SLIDE, APART] = [0.32, 0.42, 0.11];
const CHIPS = 340;
/** They lie right below the lamp. Anything lighter than this would only shine. */
const WHITE = '#b5b0a6';
/** What somebody does, as it stands next to their name. */
const DOES: Partial<Record<Said['what'], string>> = { check: 'checks', call: 'calls', bet: 'bets', raise: 'raises', 'all in': 'all in' };

/** Where a card goes, and what somebody sees of it there. */
interface Goal {
  at: Spot;
  size: Size;
  /** On its face. */
  up: boolean;
  /** It stays there. Otherwise it goes back into the pack. */
  stays: boolean;
  tilt: number;
  wait: number;
  /** What is on it from then on. Until it sets out, it still shows what it was before. */
  card?: number;
}
/** One of the seventeen places where a card can be: two for everybody, and five in the middle. */
interface Card {
  card: number;
  x: number;
  z: number;
  wide: number;
  tilt: number;
  /** 0 on its back, 1 on its face. */
  up: number;
  there: boolean;
  from: { x: number; z: number; wide: number; tilt: number; up: number };
  goals: Goal[];
  gone: number;
  wait: number;
}
/** Some chips that are on their way from one place to another. */
interface Slide {
  much: number;
  from: Spot;
  to: string;
  end: Spot;
  gone: number;
  wait: number;
}

const wideOf = (size: Size) => CARD[size][0];

/** The poker table while somebody looks at it. `lamp` goes up, because nobody can see anything from above it. */
export function poker(casa: Casa, renderer: THREE.WebGLRenderer, lamp: THREE.Object3D): Place {
  const game = host();
  const front = new Front(renderer);
  const root = casa.root.querySelector<HTMLElement>('[data-backroom="poker"]')!;
  const layer = root.querySelector<HTMLElement>('.touch')!;

  /* What there is ------------------------------------------------------------------------------ */

  const lit = probe('poker');
  const paper = { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.3 } as const;
  const tiles = (many: number) => new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4);
  const shape = sheet(1);
  const tile = tiles(17);
  shape.setAttribute('tile', tile);
  const fronts = front.many(shape, made({ map: faces(casa.small), tiles: true, colour: WHITE, skin: paper, lit }), 17);
  /** The pack is made of the same ones. */
  const backs = front.many(sheet(-1), made({ map: back(), colour: WHITE, skin: paper, lit }), 17 + 14);
  const chip = disc();
  const kinds = tiles(CHIPS);
  chip.setAttribute('tile', kinds);
  const chips = front.many(chip, made({ map: chipFaces(), tiles: true, colour: WHITE, skin: { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.42 }, lit }), CHIPS);
  const shades = front.many(FLAT, new Bright({ color: '#050302', map: soft(), transparent: true, opacity: 0.42, depthWrite: false }), 24, -1);
  const under = front.shades(80, 0.5, -1);
  /** Around the cards that have won. */
  const rings = front.many(FLAT, new Bright({ map: frame(), color: '#ffcf5a', transparent: true, depthWrite: false }), 19, 2);

  const cards: Card[] = Array.from({ length: 17 }, () => ({ card: 0, x: DECK[0], z: DECK[1], wide: wideOf('theirs'), tilt: 0, up: 0, there: false, from: { x: 0, z: 0, wide: 0, tilt: 0, up: 0 }, goals: [], gone: 1, wait: 0 }));
  /** What lies in every place, without what is still on its way there. */
  const heaps = new Map<string, { at: Spot; much: number; change: boolean }>();
  let slides: Slide[] = [];
  let button: Spot | null = null;
  let won: number[] = [];

  /* What is written next to it ------------------------------------------------------------------ */

  const signs = Array.from({ length: 6 }, () => {
    const [name, chips, note, left] = [h('b'), h('span'), h('i'), h('u')];
    return { el: h('div', { class: 'who', hidden: true }, name, h('span', null, chips, note), left), name, chips, note, left };
  });
  const pot = h('div', { class: 'who pot', hidden: true });
  layer.append(...signs.map((s) => s.el), pot);

  /* Following the game ------------------------------------------------------------------------- */

  let tall = casa.stacked;
  let was: State | null = null;
  let me = -1;
  let fresh = true;

  const goalOf = (k: number, s: State): { card: number; goal: Omit<Goal, 'wait'> } | null => {
    if (k > 11) {
      const card = s.board[k - 12];
      return card === undefined ? null : { card, goal: { at: SPOTS[k - 12]!, size: 'board', up: true, stays: true, tilt: 0 } };
    }
    const [seat, j] = [k >> 1, k & 1];
    const chair = s.chairs[seat];
    if (!chair?.plays) return null;
    const mine = seat === s.me;
    const place = seats(tall)[seen(seat, s.me)]!;
    const side = j - 0.5;
    const card = chair.cards[j];
    return {
      card: card ?? 0,
      goal: { at: [place.cards[0] + side * (mine ? PAIR.own : card === undefined ? PAIR.theirs : PAIR.shown), place.cards[1]], size: mine ? 'own' : 'theirs', up: card !== undefined, stays: true, tilt: mine ? 0 : -side * 0.12 },
    };
  };

  const jump = (it: Card, goal: Goal) => {
    Object.assign(it, { x: goal.at[0], z: goal.at[1], wide: wideOf(goal.size), tilt: goal.tilt, up: Number(goal.up), there: goal.stays, goals: [], gone: 1, wait: 0 });
  };
  const send = (it: Card, goal: Goal) => {
    it.goals.push(goal);
    if (it.goals.length > 1) return;
    set(it);
  };
  const set = (it: Card) => {
    const [next] = it.goals;
    if (!next) return;
    if (next.card !== undefined) it.card = next.card;
    it.from = { x: it.x, z: it.z, wide: it.wide, tilt: it.tilt, up: it.up };
    it.gone = 0;
    it.wait = next.wait;
  };
  const same = (it: Card, goal: Omit<Goal, 'wait'>) => {
    const last = it.goals.at(-1);
    return last ? last.stays && last.at[0] === goal.at[0] && last.at[1] === goal.at[1] && last.up === goal.up : it.there && it.x === goal.at[0] && it.z === goal.at[1] && it.up === Number(goal.up);
  };

  /** Finds out what has changed on the table, and sends everything on its way. */
  function follow(now: boolean): void {
    const s = game.state;
    const next = s && s.phase !== 'before';
    const again = !!s && !!was && s.table === was.table && s.me === me;
    now ||= !again;
    const dealt = again && s.hand !== was!.hand;
    const over = s?.phase === 'over';

    // Everybody gets one card after the other, beginning with whoever sits next to the button.
    const order = s ? Array.from({ length: 6 }, (_, i) => (s.button + 1 + i) % 6).filter((i) => s.chairs[i]?.plays) : [];
    const before = was?.board.length ?? 0;
    cards.forEach((it, k) => {
      const to = next ? goalOf(k, s) : null;
      if (!to) {
        if (now) Object.assign(it, { there: false, goals: [], gone: 1 });
        else if (it.there && it.goals.at(-1)?.stays !== false) send(it, { at: DECK, size: 'theirs', up: false, stays: false, tilt: 0, wait: k > 11 ? (k - 12) * 0.03 : 0 });
        return;
      }
      if (now) {
        it.card = to.card;
        return jump(it, { ...to.goal, wait: 0 });
      }
      if (dealt && it.there && it.goals.at(-1)?.stays !== false) send(it, { at: DECK, size: 'theirs', up: false, stays: false, tilt: 0, wait: 0 });
      else if (same(it, to.goal)) return;
      let wait = 0;
      if (k > 11) {
        // Three at once, and then one by one. If nobody has anything left to decide, that takes a moment each time.
        const at = k - 12;
        const street = Math.max(0, at - 2);
        const first = Math.max(0, before - 2);
        wait = (over ? 0.7 + (street - first) * (TURN / 1000) : 0.15) + (street ? 0 : at * 0.14);
      } else if (dealt || !was!.chairs[k >> 1]?.plays) wait = (it.goals.length ? 0.1 : 0.45) + (order.indexOf(k >> 1) + (k & 1) * order.length) * APART;
      else if (over) wait = 0.25;
      if (!it.there && !it.goals.length) Object.assign(it, { x: DECK[0], z: DECK[1], wide: wideOf('theirs'), tilt: 0, up: 0 });
      send(it, { ...to.goal, wait, card: to.card });
    });

    heap(s, now, dealt);
    won = [];
    button = s && s.button >= 0 && s.chairs[s.button] && s.phase !== 'before' ? seats(tall)[seen(s.button, s.me)]!.button : null;
    was = s;
    me = s?.me ?? -1;
    label();
    fresh = true;
    casa.next();
  }

  /** The chips: what everybody has, what they have put in, and what is in the middle. */
  function heap(s: State | null, now: boolean, dealt: boolean): void {
    const places = seats(tall);
    const goal = new Map<string, { at: Spot; much: number; change: boolean }>();
    const old = was;
    s?.chairs.forEach((c, i) => {
      if (!c) return;
      const at = places[seen(i, s.me)]!;
      goal.set(`has ${i}`, { at: at.chips, much: c.chips, change: true });
      goal.set(`bet ${i}`, { at: at.bet, much: c.bet, change: false });
    });
    const middle = s && s.phase === 'play' ? s.pot - s.chairs.reduce((sum, c) => sum + (c?.bet ?? 0), 0) : 0;
    goal.set('pot', { at: POT, much: middle, change: false });
    slides = [];
    if (!now && s && old) {
      const slide = (from: Spot, to: string, much: number, wait: number) => much > 0 && goal.has(to) && slides.push({ much, from, to, end: goal.get(to)!.at, gone: 0, wait });
      const over = s.phase === 'over' && old.phase === 'play';
      const swept = over || s.board.length !== old.board.length;
      let late = 0;
      s.chairs.forEach((c, i) => {
        const o = old.chairs[i];
        if (!c) return;
        const at = places[seen(i, s.me)]!;
        const paid = dealt ? c.bet : swept ? 0 : c.bet - (o?.bet ?? 0);
        slide(at.chips, `bet ${i}`, paid, dealt ? 0.2 : 0);
        // What they put in last, together with what already was in front of them. It all goes to the middle.
        const spent = swept && o && !dealt ? Math.max(0, o.bet + Math.max(0, o.chips - c.chips + (s.won.find((w) => w.seat === i)?.chips ?? 0))) : 0;
        if (spent) {
          if (over) slides.push({ much: spent, from: at.bet, to: '', end: POT, gone: 0, wait: 0 });
          else slide(at.bet, 'pot', spent, 0.05);
          late = SLIDE;
        }
      });
      if (over) {
        const wait = late + 0.35 + game.turning * (TURN / 1000);
        for (const w of s.won) slide(POT, `has ${w.seat}`, w.chips, wait);
        // Until then, it stays where it is.
        slides.push({ much: s.pot, from: POT, to: '', end: POT, gone: 0.999, wait });
      }
    }
    heaps.clear();
    for (const [name, it] of goal) heaps.set(name, { ...it, much: it.much - slides.reduce((sum, m) => sum + (m.to === name ? m.much : 0), 0) });
  }

  /** What is written next to everybody. Who has won only gets said once all cards are on the table. */
  function label(): void {
    const s = game.state;
    signs.forEach((sign, i) => {
      const seat = s ? (i + Math.max(0, s.me)) % 6 : -1;
      const c = s?.chairs[seat];
      sign.el.hidden = !c;
      if (!c || !s) return;
      const turn = s.phase === 'play' && s.turn === seat;
      const wins = s.phase === 'over' && !game.turning ? s.won.find((w) => w.seat === seat) : undefined;
      const news = s.news.findLast((n) => n.who === c.name && DOES[n.what]);
      const spoke = s.phase === 'play' && news && news.n > (s.news.findLast((n) => ['deal', 'flop', 'turn', 'river'].includes(n.what))?.n ?? 0) ? DOES[news.what] : '';
      const texts = [c.name, plain(c.chips - (s.phase === 'over' && game.turning ? (s.won.find((w) => w.seat === seat)?.chips ?? 0) : 0)), wins ? `wins ${plain(wins.chips)}` : c.folded ? 'folded' : c.away ? 'sits out' : turn ? '' : spoke] as const;
      [sign.name, sign.chips, sign.note].forEach((el, k) => {
        if (el.textContent !== texts[k]) el.textContent = texts[k]!;
      });
      sign.el.classList.toggle('turn', turn);
      sign.el.classList.toggle('wins', !!wins);
      sign.el.classList.toggle('out', c.folded || (c.away && !c.plays));
    });
    pot.hidden = !s || !s.pot || (s.phase !== 'play' && !game.turning);
    pot.textContent = s ? plain(s.pot) : '';
    won = s?.phase === 'over' && !game.turning ? [...new Set(s.won.flatMap((w) => w.cards))] : [];
  }
  game.hear(() => {
    if (game.state?.version === was?.version && game.state?.table === was?.table && game.state?.me === me) {
      // Nothing has moved, but all the cards may be there by now.
      label();
      fresh = true;
      return casa.next();
    }
    follow(casa.still || document.hidden);
  });

  /* Drawing it ---------------------------------------------------------------------------------- */

  const [turn, flip] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const [ahead, upright] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
  const cut = (i: number) => [(i % ACROSS) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1) / DOWN, 1 / ACROSS, 1 / DOWN] as const;

  function draw(): void {
    let [n, dark, ring] = [0, 0, 0];
    cards.forEach((it, k) => {
      const shown = it.there || it.goals.length > 0;
      const grow = it.wide / 0.082;
      const moves = it.gone < 1 && it.wait <= 0;
      const lift = moves ? Math.sin(ease(it.gone) * Math.PI) * 0.035 : 0;
      const y = TOP + 0.0012 + (k > 11 ? 0 : (k & 1) * 0.0007) + lift;
      flip.setFromAxisAngle(ahead, (1 - it.up) * Math.PI);
      turn.setFromAxisAngle(upright, it.tilt).multiply(flip);
      const size = shown ? grow : 0;
      put(fronts, k, X + it.x, y, Z + it.z, turn, size, 1, size);
      put(backs, k, X + it.x, y, Z + it.z, turn, size, 1, size);
      tile.setXYZW(k, ...cut(it.card));
      if (shown) put(shades, dark++, X + it.x + 0.002 + lift * 0.2, TOP + 0.0005, Z + it.z + 0.004 + lift * 0.4, NONE, it.wide * 1.2 + lift, 1, it.wide * 1.4 * 1.14 + lift);
      if (it.there && !it.goals.length && it.up === 1 && won.includes(it.card)) put(rings, ring++, X + it.x, y + 0.0008, Z + it.z, NONE, it.wide * 1.09, 1, it.wide * 1.4 * 1.065);
    });
    // The rest of the pack, on its back.
    flip.setFromAxisAngle(ahead, Math.PI);
    const pack = wideOf('theirs') / 0.082;
    for (let i = 0; i < 14; i++) put(backs, 17 + i, X + DECK[0] + (i % 3) * 0.0003, TOP + 0.001 + i * 0.0011, Z + DECK[1], flip, pack, 1, pack);
    put(shades, dark++, X + DECK[0] + 0.004, TOP + 0.0005, Z + DECK[1] + 0.008, NONE, wideOf('theirs') * 1.3, 1, wideOf('theirs') * 1.4 * 1.22);

    let round = 0;
    const heaped = (x: number, z: number, much: number, change: boolean, lift = 0) => {
      piles(much, change).forEach((pile, i) => {
        if (!pile.length) return;
        const [a, b] = PILES[i]!;
        put(under, round++, X + x + a + 0.002, TOP + 0.0006, Z + z + b + 0.004, NONE, CHIP.r * 3.1 + lift, 1, CHIP.r * 3.1 + lift);
        pile.forEach((kind, k) => {
          if (n >= CHIPS) return;
          // Nobody stacks them that neatly.
          const off = Math.sin((k + 1) * 12.9 + i * 7.1 + x * 31) * 0.0011;
          turn.setFromAxisAngle(upright, k * 2.4 + i);
          put(chips, n, X + x + a + off, TOP + 0.0005 + (k + 0.5) * CHIP.high + lift, Z + z + b + off * 0.6, turn, 1);
          kinds.setXYZW(n++, kind / 7, 0, 1 / 7, 1);
        });
      });
    };
    for (const { at, much, change } of heaps.values()) if (much > 0) heaped(...at, much, change);
    if (!game.state) idle(heaped);
    for (const { much, from, end, gone, wait, to } of slides) {
      if (wait > 0 && to) continue;
      const t = ease(gone);
      heaped(from[0] + (end[0] - from[0]) * t, from[1] + (end[1] - from[1]) * t, much, false, gone < 0.99 ? Math.sin(t * Math.PI) * 0.02 : 0);
    }
    if (button) {
      put(chips, n, X + button[0], TOP + 0.0045, Z + button[1], NONE, 1.05, 1.3, 1.05);
      kinds.setXYZW(n++, 6 / 7, 0, 1 / 7, 1);
      put(under, round++, X + button[0] + 0.002, TOP + 0.0006, Z + button[1] + 0.004, NONE, CHIP.r * 3.1);
    }
    [chips.count, shades.count, under.count, rings.count] = [n, dark, round, ring];
    for (const it of [fronts, backs, chips, shades, under, rings]) it.instanceMatrix.needsUpdate = true;
    tile.needsUpdate = kinds.needsUpdate = true;
  }
  /** Before anybody plays, all the chips stand where somebody has put them away. */
  const idle = (heaped: (x: number, z: number, much: number, change: boolean) => void) => {
    heaped(POT[0], POT[1] - 0.05, WORTH[0] * 6 + WORTH[1] * 4 + WORTH[2] * 11 + WORTH[3] * 9 + WORTH[4] * 12, true);
    heaped(POT[0] + 0.12, POT[1] - 0.05, START_AGAIN, true);
  };

  /** Moves everything along. Says whether anything is still on its way. */
  function move(dt: number): boolean {
    let busy = false;
    for (const it of cards) {
      const [goal] = it.goals;
      if (!goal) continue;
      busy = true;
      if ((it.wait -= dt) > 0) continue;
      if (it.gone === 0) sound('card', goal.stays ? 0.5 : 0.25);
      it.gone = Math.min(1, it.gone + dt / LONG);
      const [t, f] = [ease(it.gone), it.from];
      it.x = f.x + (goal.at[0] - f.x) * t;
      it.z = f.z + (goal.at[1] - f.z) * t;
      it.wide = f.wide + (wideOf(goal.size) - f.wide) * t;
      it.tilt = f.tilt + (goal.tilt - f.tilt) * t;
      it.up = f.up + (Number(goal.up) - f.up) * Math.min(1, t * 1.15);
      if (it.gone < 1) continue;
      Object.assign(it, { x: goal.at[0], z: goal.at[1], up: Number(goal.up), there: goal.stays });
      it.goals.shift();
      set(it);
    }
    for (const it of slides) {
      busy = true;
      if ((it.wait -= dt) > 0) continue;
      if (it.gone === 0) sound('chip', Math.min(1, 0.4 + it.much / 600));
      it.gone += dt / SLIDE;
      if (it.gone < 1) continue;
      const goal = heaps.get(it.to);
      if (goal) goal.much += it.much;
      if (it.to) sound('chip', 0.7);
    }
    slides = slides.filter((it) => it.gone < 1);
    return busy;
  }

  /* As a place ---------------------------------------------------------------------------------- */

  let size = '';
  let pose!: ReturnType<Place['pose']>;
  const low = lamp.position.y;
  const v = new THREE.Vector3();
  const box = new THREE.Box3(new THREE.Vector3(X - 1.25, TOP - 0.02, Z - 0.68), new THREE.Vector3(X + 1.25, TOP + 0.16, Z + 0.68));
  /** Puts the names where the chairs are. */
  function write(width: number, height: number): void {
    const names = [...seats(tall).map((s) => s.name), [POT[0], POT[1] + 0.095] as Spot];
    [...signs.map((s) => s.el), pot].forEach((el, i) => {
      const [x, y] = seenAt(pose, v.set(X + names[i]![0], TOP, Z + names[i]![1]), width, height);
      el.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
    });
  }
  const clock = () => {
    const { state, at } = game;
    if (state?.phase !== 'play' || !at) return;
    signs[seen(state.turn, state.me)]?.left.style.setProperty('--left', String(Math.min(1, at.left / 45)));
  };
  let ticking = 0;

  const place: Place = {
    id: 'backroom/poker',
    root,
    handle: new THREE.Box3(new THREE.Vector3(X - TABLE.half - TABLE.r, TOP - 0.12, Z - TABLE.r), new THREE.Vector3(X + TABLE.half + TABLE.r, TOP + 0.05, Z + TABLE.r)),
    pose(width, height) {
      const now = `${width} ${height} ${casa.stacked}`;
      if (now === size) return pose;
      size = now;
      const [top, far] = [width > 760 ? 66 : 58, reach(casa.stacked)];
      const free = casa.stacked
        ? { x: 6, y: top + 4, w: width - 12, h: height * SHARE - top - 12 }
        : { x: 24, y: Math.min(top, height * 0.12), w: width - root.querySelector<HTMLElement>('.sheet')!.offsetWidth - 28 - 48, h: height * 0.97 - Math.min(top, height * 0.12) };
      const points = [[-far.x, far.far], [far.x, far.far], [far.x, far.near], [-far.x, far.near]].map(([x, z]) => new THREE.Vector3(X + x!, TOP, Z + z!));
      // Eyes get used to a table that is brighter than the room around it.
      pose = { ...fitted({ points, turn: 0, nod: casa.stacked ? 1.26 : 1.16, lens: 0.34 }, free, width, height, ROOM.top - 0.3), exposure: 0.74 };
      if (tall !== casa.stacked) {
        tall = casa.stacked;
        follow(true);
      }
      write(width, height);
      return pose;
    },
    approach() {
      game.arrive();
      void pickUp('poker');
      clock();
      ticking = window.setInterval(clock, 1000);
    },
    leave() {
      clearInterval(ticking);
      game.depart();
      putDown('poker');
    },
    ready: front.ready,
    draw: front.draw,
    around: true,
    update(_, dt, share) {
      const high = low + share * LIFT;
      const lifted = high !== lamp.position.y;
      lamp.position.y = high;
      const busy = move(dt);
      if (lifted) {
        draw();
        return true;
      }
      if (!busy && !fresh) return false;
      fresh = false;
      draw();
      return box;
    },
  };
  draw();
  return place;
}
const START_AGAIN = 2000;

/** A chip. Its side and its face are in the same picture: the side in the strip at the top. */
function disc(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(CHIP.r, CHIP.r, CHIP.high * 0.94, 28, 1);
  const { uv, normal, position } = g.attributes as Record<'uv' | 'normal' | 'position', THREE.BufferAttribute>;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, position.getX(i) / CHIP.r / 2 + 0.5, (0.5 - position.getZ(i) / CHIP.r / 2) * 0.8);
    else uv.setXY(i, uv.getX(i), 0.82 + uv.getY(i) * 0.16);
  }
  return g;
}
