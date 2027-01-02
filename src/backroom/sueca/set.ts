import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { h } from '../../casa/dom';
import type { Place } from '../../casa/room';
import { Front } from '../../games/front';
import { SUITS, suit, type Card } from '../../games/patience/rules';
import { pointer } from '../../games/point';
import { open } from '../../games/sounds';
import { pickUp, putDown } from '../desk';
import { SMALL } from '../plan';
import { probe } from '../stuff';
import { red, sign } from '../table/cards';
import { lying, NONE_YET, Papers, send, SHORT, THICK, type Lying, type Paper as Any } from '../table/papers';
import { layerOf, rootOf, view } from '../table/view';
import { HOUSE, THINK } from './game';
import { host } from './host';
import { covers, HELD, names, notes, own, PACK, played, reach, seen, sorted, taken, theirs, turned, under, WIDE } from './layout';
import { CARDS, next, SEATS, sideOf, who } from './round';
import { many } from './words';

const { x: X, z: Z, top: TOP } = SMALL;
const ALL = SEATS * CARDS;
/** How far the ones somebody can play move away from the others, and the one they are about to play. */
const READY = 0.013;
/** On a phone, it says right above them who plays them. */
const picks = (tall: boolean): number => (tall ? 0.023 : 0.034);
/** How long a card is on its way, in seconds: from hand to table, to whoever has won it, and back into the pack. */
const [LONG, SWEEP, BACK] = [0.32, 0.42, 0.25];
/** When the next one gets dealt, in seconds. All forty together take as long as the server thinks they do. */
const [FIRST, APART] = [0.05, 0.033];
/** One of the forty cards, and whose it was. */
interface Paper extends Any {
  seat: number;
}

/** The small table for Sueca, while somebody looks at it. */
export function sueca(casa: Casa, renderer: THREE.WebGLRenderer): Place {
  const game = host();
  const front = new Front(renderer);
  const layer = layerOf(casa, 'sueca');

  /* What there is ------------------------------------------------------------------------------ */

  const pack = (i: number): Lying => lying({ at: PACK, tilt: 0 }, WIDE.theirs, false, 0.001 + i * THICK);
  const papers: Paper[] = Array.from({ length: ALL }, (_, i) => ({ seat: i % SEATS, card: NONE_YET, now: pack(i), was: pack(i), goals: [], gone: 0 }));
  const cards = new Papers(front, papers, { on: SMALL, lit: probe('sueca'), small: casa.small, under, ringed: (card) => card === best || card === picked, lone: (i) => !(Math.floor(i / SEATS) % 4) });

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
      if (!cards.move(dt) && !fresh) return false;
      fresh = false;
      cards.draw();
      return box;
    },
  };
  cards.draw();
  return place;
}
