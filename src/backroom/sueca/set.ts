import * as THREE from 'three';
import { Bright } from '../../casa/bright';
import type { Casa } from '../../casa/casa';
import { h } from '../../casa/dom';
import { ease } from '../../casa/gadget';
import type { Place } from '../../casa/room';
import { FLAT, Front, NONE, put } from '../../games/front';
import { ACROSS, DOWN } from '../../games/patience/faces';
import { CARD as PRINTED } from '../../games/patience/layout';
import { sheet } from '../../games/patience/paper';
import { SUITS, suit, type Card } from '../../games/patience/rules';
import { pointer } from '../../games/point';
import { open, sound } from '../../games/sounds';
import { pickUp, putDown } from '../desk';
import { SMALL } from '../plan';
import { made, probe } from '../stuff';
import { red, sign } from '../table/cards';
import { pictures } from '../table/pictures';
import { layerOf, rootOf, view } from '../table/view';
import { HOUSE, THINK } from './game';
import { host } from './host';
import { covers, HELD, HIGH, names, notes, own, PACK, played, reach, seen, sorted, taken, theirs, turned, under, WIDE, type Lies } from './layout';
import { CARDS, next, SEATS, sideOf, who } from './round';
import { many } from './words';

const { x: X, z: Z, top: TOP } = SMALL;
const ALL = SEATS * CARDS;
/** A card that nobody here knows. */
const NONE_YET = -1;
/** How thick a card is. They would be thinner, but then nobody could see which one is on top. */
const THICK = 0.0005;
/** How far the ones somebody can play move away from the others, and the one they are about to play. */
const READY = 0.013;
/** On a phone, it says right above them who plays them. */
const picks = (tall: boolean): number => (tall ? 0.023 : 0.034);
/** How long a card is on its way, in seconds: from hand to table, to whoever has won it, back into the pack, and only a little. */
const [LONG, SWEEP, BACK, SHORT] = [0.32, 0.42, 0.25, 0.13];
/** When the next one gets dealt, in seconds. All forty together take as long as the server thinks they do. */
const [FIRST, APART] = [0.05, 0.033];
/** They lie in the light of the lamps on the walls. */
const WHITE = '#ddd6c8';

interface Lying {
  x: number;
  y: number;
  z: number;
  wide: number;
  tilt: number;
  /** 0 on its back, 1 on its face. */
  up: number;
}
interface Goal extends Lying {
  long: number;
  wait: number;
}
/** One of the forty cards: whose it was, which one it is, and where it goes. */
interface Paper {
  seat: number;
  card: Card;
  now: Lying;
  was: Lying;
  goals: Goal[];
  gone: number;
}

const lying = ({ at: [x, z], tilt }: Lies, wide: number, up: boolean, y: number): Lying => ({ x, y, z, wide, tilt, up: Number(up) });
const same = (a: Lying, b: Lying) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z) + Math.abs(a.y - b.y) + Math.abs(a.wide - b.wide) < 1e-6 && a.up === b.up && a.tilt === b.tilt;

/** The small table for Sueca, while somebody looks at it. */
export function sueca(casa: Casa, renderer: THREE.WebGLRenderer): Place {
  const game = host();
  const front = new Front(renderer);
  const layer = layerOf(casa, 'sueca');

  /* What there is ------------------------------------------------------------------------------ */

  const lit = probe('sueca');
  const paper = { colour: '#ffffff', grain: 'mottled', depth: 0, gloss: 0.3 } as const;
  const { faces, back, soft, frame } = pictures(casa.small);
  const shape = sheet(1);
  const tile = new THREE.InstancedBufferAttribute(new Float32Array(ALL * 4), 4);
  shape.setAttribute('tile', tile);
  const fronts = front.many(shape, made({ map: faces, tiles: true, colour: WHITE, skin: paper, lit }), ALL);
  const backs = front.many(sheet(-1), made({ map: back, colour: WHITE, skin: paper, lit }), ALL);
  const shades = front.many(FLAT, new Bright({ color: '#050302', map: soft, transparent: true, opacity: 0.42, depthWrite: false }), ALL, -1);
  /** Around the card that takes the trick, and the one somebody is about to play. */
  const rings = front.many(FLAT, new Bright({ map: frame, color: '#ffcf5a', transparent: true, depthWrite: false }), 2, 2);

  const pack = (i: number): Lying => lying({ at: PACK, tilt: 0 }, WIDE.theirs, false, 0.001 + i * THICK);
  const papers: Paper[] = Array.from({ length: ALL }, (_, i) => ({ seat: i % SEATS, card: NONE_YET, now: pack(i), was: pack(i), goals: [], gone: 0 }));

  /* What is written next to it ------------------------------------------------------------------ */

  const signs = Array.from({ length: SEATS }, (_, place) => {
    const [name, note, left] = [h('b'), h('i'), h('u')];
    return { el: h('div', { class: place ? 'who' : 'who near', hidden: true }, name, h('span', null, note), left), name, note, left };
  });
  const note = () => h('div', { class: 'who note', hidden: true });
  const [ours, others, trumps] = [note(), note(), note()];
  layer.append(...signs.map((s) => s.el), ours, others, trumps);

  /* Following the game ------------------------------------------------------------------------- */

  let tall = casa.stacked;
  /** Which round is on the table, and whose cards face whoever looks. */
  let [round, eyes] = ['', ''];
  /** Which of the forty has been played, in that order. */
  let went: number[] = [];
  /** The one that somebody is about to play, how they point, and which of the cards on the table wins. */
  let picked: Card = NONE_YET;
  let finger = false;
  let best: Card = NONE_YET;
  let fresh = true;

  const send = (it: Paper, goal: Goal, now: boolean) => {
    if (now) {
      it.now = { ...goal };
      it.goals = [];
      it.gone = 0;
      return;
    }
    const last = it.goals.at(-1);
    if (same(last ?? it.now, goal)) return;
    // Whatever has not set out yet can still go somewhere else.
    if (last && (it.goals.length > 1 || it.gone === 0)) it.goals[it.goals.length - 1] = { ...goal, wait: last.wait, long: last.long };
    else {
      it.goals = [goal];
      it.gone = 0;
    }
  };

  /** Finds out what has changed on the table, and sends everything on its way. */
  function follow(now: boolean): void {
    const s = game.state;
    const here = s ? `${s.table} ${s.me}` : '';
    if (here !== eyes) now = true;
    eyes = here;
    const plays = s && s.phase !== 'before';
    const about = plays ? `${here} ${s.round}` : '';
    const dealt = about !== round;
    round = about;
    if (dealt) went = [];
    if (dealt && plays) {
      // Nobody but the server knows what the others have, apart from the card that was turned over.
      const mine = sorted([...s.hand, ...s.plays.filter((_, k) => who(s, k) === s.me)], suit(s.trump));
      papers.forEach((it, i) => {
        const j = Math.floor(i / SEATS);
        it.card = it.seat === s.me ? mine[j]! : it.seat === s.dealer && !j ? s.trump : NONE_YET;
      });
    }
    best = NONE_YET;
    if (!plays) papers.forEach((it, i) => send(it, { ...pack(i), long: LONG, wait: 0 }, now));
    else lay(s.me, s.dealer, s.trump, dealt, now);
    label();
    fresh = true;
    casa.next();
  }

  /** Where all forty of them belong, as far as somebody has seen the round. */
  function lay(me: number, dealer: number, trump: Card, dealt: boolean, now: boolean): void {
    const { table, now: { tricks }, swept, may, hand } = game;
    if (!may.includes(picked)) picked = NONE_YET;
    const wrong = went.findIndex((i, k) => papers[i]!.card !== table.plays[k]);
    if (wrong >= 0) went.length = wrong;
    for (let k = went.length; k < table.plays.length; k++) {
      const [seat, card] = [who(table, k), table.plays[k]!];
      const has = papers.flatMap((it, i) => (it.seat === seat && !went.includes(i) ? [i] : []));
      const any = has.filter((i) => papers[i]!.card === NONE_YET);
      const i = has.find((j) => papers[j]!.card === card) ?? any[any.length >> 1]!;
      papers[i]!.card = card;
      went.push(i);
    }
    const go = (i: number, to: Lying, long: number, wait = 0) => {
      const it = papers[i]!;
      if (dealt && !now) {
        // All of them go back into the pack first, and then around the table, one by one.
        const turn = Math.floor(i / SEATS) * SEATS + ((it.seat - next(dealer) + SEATS) % SEATS);
        it.goals = [{ ...pack(i), long: BACK, wait: 0 }, { ...to, long: LONG, wait: FIRST + turn * APART }];
        it.gone = 0;
      } else send(it, { ...to, long, wait }, now);
    };

    const side = sideOf(Math.max(0, me));
    const count = [0, 0];
    tricks.forEach(({ first, cards, winner }, t) => {
      const mine = sideOf(winner) === side;
      const gone = t < swept;
      const n = gone ? count[Number(mine)]!++ : 0;
      cards.forEach((card, k) => {
        const i = went[t * SEATS + k]!;
        if (gone) go(i, lying(taken(mine, n, tall), WIDE.theirs, false, 0.001 + (n * SEATS + k) * THICK), SWEEP, k * 0.03);
        else go(i, lying(played(seen((first + k) % SEATS, me)), WIDE.played, true, 0.0012 + k * THICK * 1.6), LONG);
        if (!gone && cards.length === SEATS && (first + k) % SEATS === winner) best = card;
      });
    });

    for (let seat = 0; seat < SEATS; seat++) {
      const rest = papers.flatMap((it, i) => (it.seat === seat && !went.includes(i) ? [i] : []));
      if (seat === me) {
        const order = sorted(hand, suit(trump));
        const lies = own(rest.length, tall);
        for (const i of rest) {
          const { card } = papers[i]!;
          const j = order.indexOf(card);
          const to = lying(lies[j] ?? lies[0]!, tall ? WIDE.tall : WIDE.own, true, HELD + j * THICK);
          to.z -= card === picked ? picks(tall) : may.includes(card) ? READY : 0;
          go(i, to, SHORT);
        }
        continue;
      }
      const place = seen(seat, me);
      const hidden = rest.filter((i) => papers[i]!.card === NONE_YET);
      const lies = theirs(place, hidden.length);
      hidden.forEach((i, j) => go(i, lying(lies[j]!, WIDE.theirs, false, HELD + j * THICK), LONG));
      for (const i of rest) if (papers[i]!.card !== NONE_YET) go(i, lying(turned(place), WIDE.trump, true, 0.0012 + CARDS * THICK), LONG);
    }
  }

  /** What is written next to everybody, and next to what they have won. */
  function label(): void {
    const s = game.state;
    const { now: { turn, tricks, taken: got, points }, full, over, done } = game;
    const winner = full ? tricks.at(-1)!.winner : -1;
    const write = (el: HTMLElement, text: string) => el.textContent !== text && (el.textContent = text);
    signs.forEach(({ el, name, note }, place) => {
      el.hidden = !s;
      if (!s) return;
      const seat = (place + Math.max(0, s.me)) % SEATS;
      const c = s.chairs[seat];
      const deals = s.phase !== 'before' && seat === s.dealer;
      write(name, seat === s.me ? 'You' : (c?.name ?? HOUSE[seat]!));
      const hint = seat === s.me && picked !== NONE_YET && finger;
      note.classList.toggle('tap', hint);
      write(note, seat === winner ? (seat === s.me ? 'take it' : 'takes it') : hint ? 'tap it once more' : c?.away ? 'is away' : deals ? 'dealer' : s.me >= 0 && place === 2 ? 'your partner' : s.phase === 'before' && !c ? 'the house' : '');
      el.classList.toggle('turn', s.phase === 'play' && done && seat === turn);
      el.classList.toggle('wins', seat === winner || (over && s.won === sideOf(seat)));
      el.classList.toggle('out', !!c?.away);
    });
    const side = sideOf(Math.max(0, s?.me ?? 0));
    for (const [el, k] of [[ours, side], [others, 1 - side]] as const) {
      el.hidden = !round || !got[k];
      write(el, over ? many(points[k]!, 'point') : many(got[k]!, 'trick'));
    }
    trumps.hidden = !round || !s;
    if (s && round) {
      const which = suit(s.trump);
      if (trumps.dataset.is !== String(which)) trumps.replaceChildren('Trumps', h('i', null, `: ${SUITS[which]!}`), ' ', h('span', { class: red(which) ? 'red' : '' }, sign(which)));
      trumps.dataset.is = String(which);
    }
  }
  game.hear(() => follow(casa.still || document.hidden));

  /* For whoever plays with a finger or a mouse --------------------------------------------------- */

  const where = pointer(casa, () => place, new THREE.Vector3(X, TOP, Z));
  /** The card they point at, if they could play it now. */
  const pointed = (e: MouseEvent): Card => {
    const p = where(e);
    const s = game.state;
    if (!p || !s || !game.may.length) return NONE_YET;
    const order = sorted(game.hand, suit(s.trump));
    const lies = own(order.length, tall);
    // The ones to the right lie on top of the others.
    const j = lies.findLastIndex((it, i) => covers(it, tall ? WIDE.tall : WIDE.own, [p.x - X, p.z - Z], order[i] === picked ? picks(tall) : 0));
    const card = order[j] ?? NONE_YET;
    return game.may.includes(card) ? card : NONE_YET;
  };
  const pick = (card: Card) => {
    if (card === picked) return;
    picked = card;
    follow(casa.still);
  };
  layer.addEventListener('pointerdown', (e) => (finger = e.pointerType !== 'mouse'));
  layer.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    finger = false;
    const card = pointed(e);
    layer.style.cursor = card === NONE_YET ? '' : 'pointer';
    pick(card);
  });
  layer.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && pick(NONE_YET));
  layer.addEventListener('click', (e) => {
    open();
    const card = pointed(e);
    // A finger covers what it touches. So it picks a card first, and plays it when it touches that again.
    if (card !== NONE_YET && (!finger || card === picked)) game.play(card);
    else pick(card);
  });

  /* Drawing it ---------------------------------------------------------------------------------- */

  const [turn, flip] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const [ahead, upright] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
  function draw(): void {
    let [dark, ring] = [0, 0];
    papers.forEach(({ card, now: it, goals }, k) => {
      const grow = it.wide / PRINTED.wide;
      flip.setFromAxisAngle(ahead, (1 - it.up) * Math.PI);
      turn.setFromAxisAngle(upright, it.tilt).multiply(flip);
      put(fronts, k, X + it.x, TOP + it.y, Z + it.z, turn, grow, 1, grow);
      put(backs, k, X + it.x, TOP + it.y, Z + it.z, turn, grow, 1, grow);
      const i = Math.max(0, card);
      tile.setXYZW(k, (i % ACROSS) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1) / DOWN, 1 / ACROSS, 1 / DOWN);
      turn.setFromAxisAngle(upright, it.tilt);
      // A pack throws one shadow, and so do cards in somebody's hand.
      const [high, lone] = [Math.max(0, it.y - 0.012), it.up > 0 || goals.length > 0 || !(Math.floor(k / SEATS) % 4)];
      if (lone) put(shades, dark++, X + it.x + 0.002 + high * 0.2, TOP + 0.0005 + under({ at: [it.x, it.z], tilt: it.tilt }, it.wide), Z + it.z + 0.003 + high * 0.4, turn, it.wide * 1.18 + high, 1, it.wide * HIGH * 1.13 + high);
      if (it.up === 1 && card !== NONE_YET && (card === best || card === picked) && ring < 2) put(rings, ring++, X + it.x, TOP + it.y + 0.0004, Z + it.z, turn, it.wide * 1.07, 1, it.wide * HIGH * 1.05);
    });
    [shades.count, rings.count] = [dark, ring];
    for (const it of [fronts, backs, shades, rings]) it.instanceMatrix.needsUpdate = true;
    tile.needsUpdate = true;
  }

  /** Moves everything along. Says whether anything is still on its way. */
  function move(dt: number): boolean {
    let busy = false;
    for (const it of papers) {
      const [goal] = it.goals;
      if (!goal) continue;
      busy = true;
      if ((goal.wait -= dt) > 0) continue;
      if (it.gone === 0) {
        it.was = { ...it.now };
        if (goal.long > SHORT) sound('card', goal.up ? 0.5 : 0.25);
      }
      it.gone = Math.min(1, it.gone + dt / goal.long);
      const [t, a, b] = [ease(it.gone), it.was, goal];
      const at = (k: keyof Lying, s = t) => a[k] + (b[k] - a[k]) * s;
      const far = Math.hypot(b.x - a.x, b.z - a.z);
      it.now = { x: at('x'), y: at('y') + Math.sin(t * Math.PI) * Math.min(0.05, far * 0.14 + (a.up === b.up ? 0 : 0.03)), z: at('z'), wide: at('wide'), tilt: at('tilt'), up: at('up', Math.min(1, t * 1.15)) };
      if (it.gone < 1) continue;
      const { long: _, wait: __, ...end } = goal;
      it.now = end;
      it.goals.shift();
      it.gone = 0;
    }
    return busy;
  }

  /* As a place ---------------------------------------------------------------------------------- */

  const box = new THREE.Box3(new THREE.Vector3(X - SMALL.half, TOP - 0.02, Z - SMALL.half), new THREE.Vector3(X + SMALL.half, TOP + 0.09, Z + SMALL.half + 0.08));
  const clock = () => {
    const { state, at, now } = game;
    if (!state || !at || now.turn < 0) return;
    signs[seen(now.turn, state.me)]!.left.style.setProperty('--left', String(at.left ? Math.min(1, at.left / (THINK / 1000)) : 0));
  };
  let ticking = 0;

  const place: Place = {
    id: 'backroom/sueca',
    root: rootOf(casa, 'sueca'),
    handle: new THREE.Box3(new THREE.Vector3(X - SMALL.half, TOP - 0.13, Z - SMALL.half), new THREE.Vector3(X + SMALL.half, TOP + 0.05, Z + SMALL.half)),
    pose: view(casa, 'sueca', {
      on: SMALL,
      reach,
      nod: { tall: 1.3, wide: 1.2 },
      exposure: 1.1,
      // There is a beam right above it.
      ceiling: 2.95,
      turned() {
        tall = casa.stacked;
        follow(true);
      },
      signs(tall) {
        const note = notes(tall);
        return [...signs.map(({ el }, i) => [el, names(tall)[i]!] as const), [ours, note.ours], [others, note.theirs], [trumps, note.trumps]];
      },
    }),
    approach() {
      game.arrive();
      void pickUp('sueca');
      clock();
      ticking = window.setInterval(clock, 1000);
    },
    leave() {
      clearInterval(ticking);
      game.depart();
      putDown('sueca');
    },
    ready: front.ready,
    draw: front.draw,
    around: true,
    update(_, dt) {
      if (!move(dt) && !fresh) return false;
      fresh = false;
      draw();
      return box;
    },
  };
  draw();
  return place;
}
