import * as THREE from 'three';
import type { Casa } from '../../casa/casa';
import { h } from '../../casa/dom';
import type { Place } from '../../casa/room';
import { Front } from '../../games/front';
import { SUITS, suit, type Card } from '../../games/patience/rules';
import { pointer } from '../../games/point';
import { open } from '../../games/sounds';
import { pickUp, putDown } from '../desk';
import { PAIR } from '../plan';
import { probe } from '../stuff';
import { covers } from '../sueca/layout';
import { many } from '../sueca/words';
import { red, sign } from '../table/cards';
import { lying, NONE_YET, Papers, send, SHORT, THICK, type Lying, type Paper } from '../table/papers';
import { layerOf, rootOf, view } from '../table/view';
import { HOUSE, THINK } from './game';
import { host } from './host';
import { HELD, names, notes, own, played, reach, seen, STOCK, taken, theirs, TURNED as ACROSS, under, WIDE } from './layout';
import { CARDS, gets, HAND, other, SEATS, slots, stock, TURNED, winners } from './round';

const { x: X, z: Z, top: TOP } = PAIR;
/** How far one's own cards come closer to the table when it is their turn, and the one somebody is about to play. */
const READY = 0.013;
const picks = (tall: boolean): number => (tall ? 0.023 : 0.034);
/** How long a card is on its way, in seconds: from hand to table, to whoever has won it, and back into the pack. */
const [LONG, SWEEP, BACK] = [0.32, 0.42, 0.25];
/** When the next one gets dealt, in seconds. */
const [FIRST, APART] = [0.1, 0.13];
/** When whoever has won a trick draws, and how much later the other one does. */
const [DRAWN, AFTER] = [0.3, 0.18];

/** The table for two, while somebody looks at it. */
export function bisca(casa: Casa, renderer: THREE.WebGLRenderer): Place {
  const game = host();
  const front = new Front(renderer);
  const layer = layerOf(casa, 'bisca');

  /* What there is ------------------------------------------------------------------------------ */

  /** The cards are in the order of the pack, the first one on top. Which ones they are, only the server knows. */
  const pack = (i: number): Lying => lying(STOCK, WIDE.stock, false, 0.0012 + (CARDS - i) * THICK);
  const papers: Paper[] = Array.from({ length: CARDS }, (_, i) => ({ card: NONE_YET, now: pack(i), was: pack(i), goals: [], gone: 0 }));
  /** The card on top of the stock. All of it throws one shadow. */
  let top = 0;
  const cards = new Papers(front, papers, { on: PAIR, lit: probe('bisca'), small: casa.small, under, ringed: (card) => card === best || card === picked, lone: (i) => i === top || held.has(i) });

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
  /** Which of the forty somebody holds. Whatever is new among them has just been drawn. */
  let held = new Set<number>();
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
    if (dealt) held = new Set();
    best = NONE_YET;
    if (plays) lay(dealt, now);
    else {
      top = 0;
      papers.forEach((it, i) => send(it, { ...pack(i), long: LONG, wait: 0 }, now));
    }
    label();
    fresh = true;
    casa.next();
  }

  /** Where all forty of them belong, as far as somebody has seen the round. */
  function lay(dealt: boolean, now: boolean): void {
    const { table, now: { tricks }, swept, may } = game;
    const { me, got: known } = game.state!;
    if (!may.includes(picked)) picked = NONE_YET;
    const go = (i: number, to: Lying, long: number, wait = 0) => {
      const it = papers[i]!;
      if (dealt && !now) {
        // All of them go back into the pack first. Then both get three, one by one, and the next one gets turned over.
        it.goals = [{ ...pack(i), long: BACK, wait: 0 }];
        if (i <= TURNED) it.goals.push({ ...to, long: LONG, wait: FIRST + i * APART });
        it.gone = 0;
      } else send(it, { ...to, long, wait }, now);
    };

    const won = winners(table).slice(0, swept);
    const got = [0, 1].map((seat) => gets(table.dealer, won, seat));
    // Nobody but the server knows the others, apart from the one that was turned over, and whatever has been played.
    for (const it of papers) it.card = NONE_YET;
    papers[TURNED]!.card = table.trump;
    got[me]?.forEach((i, j) => (papers[i]!.card = known[j] ?? NONE_YET));
    const gone: number[][] = [[], []];
    const count = [0, 0];
    tricks.forEach(({ first, cards, winner }, t) => {
      const away = t < swept;
      const n = away ? count[winner]!++ : 0;
      cards.forEach((card, k) => {
        const seat = k ? other(first) : first;
        const has = slots(got[seat]!, gone[seat]!).filter((i) => i !== undefined);
        const any = has.filter((i) => papers[i]!.card === NONE_YET);
        const i = has.find((j) => papers[j]!.card === card) ?? any[card % any.length] ?? has[0]!;
        papers[i]!.card = card;
        gone[seat]!.push(i);
        if (away) go(i, lying(taken(seen(winner, me) === 0, n), WIDE.theirs, false, 0.0012 + (n * SEATS + k) * THICK), SWEEP, k * 0.03);
        else go(i, lying(played(seen(seat, me)), WIDE.played, true, 0.0012 + k * THICK * 1.6), LONG);
        if (!away && cards.length === SEATS && seat === winner) best = card;
      });
    });

    const had = held;
    held = new Set();
    for (const seat of [0, 1]) {
      const near = seat === me;
      slots(got[seat]!, gone[seat]!).forEach((i, slot) => {
        if (i === undefined) return;
        held.add(i);
        const { card } = papers[i]!;
        const to = near ? lying(own(slot, tall), tall ? WIDE.tall : WIDE.own, card !== NONE_YET, HELD) : lying(seen(seat, me) ? theirs(slot) : own(slot, tall), WIDE.theirs, false, HELD + slot * THICK);
        if (near) to.z -= card === picked ? picks(tall) : may.includes(card) ? READY : 0;
        const first = won.at(-1) === seat;
        if (had.has(i)) go(i, to, SHORT);
        else go(i, to, LONG, swept ? DRAWN + (first ? 0 : AFTER) : 0);
      });
    }
    const rest = stock(won.length);
    top = rest[0] ?? -1;
    for (const i of rest) go(i, i === TURNED ? lying(ACROSS, WIDE.stock, true, 0.0009) : pack(i), LONG);
  }

  /** What is written next to both of them, and next to what they have won. */
  function label(): void {
    const s = game.state;
    const { now: { turn, tricks, taken: got, points }, full, over, done } = game;
    const winner = full ? tricks.at(-1)!.winner : -1;
    const write = (el: HTMLElement, text: string) => el.textContent !== text && (el.textContent = text);
    const near = Math.max(0, s?.me ?? 0);
    signs.forEach(({ el, name, note }, place) => {
      el.hidden = !s;
      if (!s) return;
      const seat = place ? other(near) : near;
      const c = s.chairs[seat];
      write(name, seat === s.me ? 'You' : (c?.name ?? HOUSE[seat]!));
      const hint = seat === s.me && picked !== NONE_YET && finger;
      note.classList.toggle('tap', hint);
      write(note, seat === winner ? (seat === s.me ? 'take it' : 'takes it') : hint ? 'tap it once more' : c?.away ? 'is away' : s.phase !== 'before' && seat === s.dealer ? 'dealer' : s.phase === 'before' && !c ? 'the house' : '');
      el.classList.toggle('turn', s.phase === 'play' && done && seat === turn);
      el.classList.toggle('wins', seat === winner || (over && s.won === seat));
      el.classList.toggle('out', !!c?.away);
    });
    for (const [el, seat] of [[ours, near], [others, other(near)]] as const) {
      el.hidden = !round || !got[seat as 0 | 1];
      write(el, over ? many(points[seat as 0 | 1], 'point') : many(got[seat as 0 | 1], 'trick'));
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
  /** What somebody holds, by its place. */
  const mine = (): (Card | undefined)[] => {
    const { got, table: { plays } } = game;
    return slots(got, plays.filter((c) => got.includes(c)));
  };
  /** The card they point at, if they could play it now. */
  const pointed = (e: MouseEvent): Card => {
    const p = where(e);
    if (!p || !game.may.length) return NONE_YET;
    return mine().find((card, slot) => card !== undefined && covers(own(slot, tall), tall ? WIDE.tall : WIDE.own, [p.x - X, p.z - Z], card === picked ? picks(tall) : READY)) ?? NONE_YET;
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

  const box = new THREE.Box3(new THREE.Vector3(X - PAIR.half, TOP - 0.02, Z - PAIR.half), new THREE.Vector3(X + PAIR.half, TOP + 0.09, Z + PAIR.half + 0.08));
  const clock = () => {
    const { state, at, now } = game;
    if (!state || !at || now.turn < 0) return;
    signs[seen(now.turn, state.me)]!.left.style.setProperty('--left', String(at.left ? Math.min(1, at.left / (THINK / 1000)) : 0));
  };
  let ticking = 0;

  const place: Place = {
    id: 'backroom/bisca',
    root: rootOf(casa, 'bisca'),
    handle: new THREE.Box3(new THREE.Vector3(X - PAIR.half, TOP - 0.13, Z - PAIR.half), new THREE.Vector3(X + PAIR.half, TOP + 0.05, Z + PAIR.half)),
    pose: view(casa, 'bisca', {
      on: PAIR,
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
      void pickUp('bisca');
      clock();
      ticking = window.setInterval(clock, 1000);
    },
    leave() {
      clearInterval(ticking);
      game.depart();
      putDown('bisca');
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
