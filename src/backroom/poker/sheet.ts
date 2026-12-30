import type { Desk, Hand } from '../../casa/desk';
import { field, fill, h, key } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { keys, news, say, toTable } from '../../games/sheets/kit';
import { caller, invitation } from '../../games/sheets/together';
import { listen, open, sound, switched } from '../../games/sounds';
import { plain } from '../../lib/numbers';
import { STEP, stepped } from './chips';
import { nameNow } from './evening';
import { BIG, THINK, type Move } from './game';
import { best, cardName, handName, rankOf, suitOf } from './hands';
import { host } from './host';
import { LONGEST, NAME, named, spelled } from './wire';
import { holding, standing, told } from './words';

/** What beats what, the best one first, and an example of each. */
const RANKING: readonly (readonly [name: string, cards: string, what: string])[] = [
  ['Straight flush', '9s 8s 7s 6s 5s', 'Five in a row, all of one suit. Up to the ace, it is a royal flush, and nothing beats that.'],
  ['Four of a kind', 'Qs Qh Qd Qc 7h', 'The same card four times.'],
  ['Full house', '8h 8c 8d Ks Kh', 'Three of one, and two of another.'],
  ['Flush', 'Ad Jd 9d 6d 3d', 'Five of one suit.'],
  ['Straight', 'Th 9c 8s 7d 6h', 'Five in a row. The ace goes above the king, or below the two.'],
  ['Three of a kind', '5s 5d 5c Kh 2d', 'The same card three times.'],
  ['Two pairs', 'Jh Js 4c 4d Ah', 'If two people have two pairs, the higher pair counts, then the other one, then the fifth card.'],
  ['Pair', 'Ts Th Kd 8c 3s', 'The same card twice.'],
  ['High card', 'Ah Jc 8d 5s 2h', 'Nothing of the above. Then the highest card counts.'],
];
const FACES = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SIGNS = ['♠', '♥', '♦', '♣'];
/** A card in the middle of some text. Whoever can't see it gets its name. */
const small = (rank: string, suit: number): HTMLElement => h('span', { class: suit === 1 || suit === 2 ? 'card red' : 'card' }, rank, h('i', null, `${SIGNS[suit]!}\uFE0E`));
const shown = (cards: readonly number[]): HTMLElement[] => cards.map((c) => h('span', { role: 'img', 'aria-label': cardName(c) }, small(FACES[rankOf(c)]!, suitOf(c))));
const example = (text: string): HTMLElement => h('span', { class: 'cards', 'aria-hidden': 'true' }, text.split(' ').map((it) => small(it[0] === 'T' ? '10' : it[0]!, 'shdc'.indexOf(it[1]!))));

/** After every change, the keys take a moment, in milliseconds. Whoever taps twice would decide about cards they have not seen yet. */
const LOOK = 400;

/** What stands next to the table: who is there, what is going on, and everything somebody can do about it. */
export function mount({ body }: Desk): Hand {
  const game = host();
  const act = (what: () => void) => () => {
    open();
    what();
    toTable(body);
  };

  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });

  /* Coming in ----------------------------------------------------------------------------------- */

  const name = h('input', { type: 'text', autocomplete: 'given-name', maxLength: LONGEST, spellcheck: false, value: nameNow() });
  const naming = field('What the others call you', name, 'Any name will do. Only whoever is at your table can read it.');
  const calls = (then: (name: string) => void) => () => {
    open();
    const it = named(name.value);
    const good = NAME.test(it);
    problem.hidden = good;
    if (good) return then(it);
    problem.textContent = it ? 'A name begins with a letter or a number, and has nothing but those, spaces, dots and dashes in it.' : 'The others have to call you something.';
    name.focus();
  };
  const code = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, placeholder: 'k7m-p2x' });
  const opens = key('Open a table', calls((it) => void game.open(it)));
  const enters = key('Go to that table', () => game.enter(code.value), true);
  const goOn = key('Back to your table', () => game.enter(game.left), true);
  const sits = key('Sit down', calls((it) => {
    toTable(body);
    void game.at!.sit(it);
  }));
  /** Whoever has written something presses Enter, or the key on a phone that says so. That only works in a form with a single line in it. */
  const form = (name: string, then: () => HTMLButtonElement, ...all: HTMLElement[]) => h('form', { class: name, onsubmit: (e) => {
    e.preventDefault();
    then().click();
  } }, all);
  const joining = form('join', () => (sits.hidden ? opens : sits), naming, h('div', { class: 'row' }, opens, sits));
  const coding = form('code', () => enters, field('Or somebody has given you a code', code), h('div', { class: 'row' }, enters, goOn));
  const door = h('div', { class: 'door' }, joining, coding);

  /* At the table ---------------------------------------------------------------------------------- */

  const status = news();
  const mine = h('p', { class: 'mine' });
  /** Only for whoever listens instead of looking: there is not much time left. */
  const hurry = h('p', { class: 'aside', role: 'status' });

  const decide = (move: Move, to = 0) => () => {
    if (!looking) act(() => game.at!.act(move, to))();
  };
  const folds = key('Fold', decide('fold'), true);
  const stays = key('Check', () => decide(game.at?.may?.owes ? 'call' : 'check')());
  const raises = key('Raise', () => decide('raise', much())());
  const slider = h('input', { type: 'range', step: String(STEP), 'aria-label': 'How much', oninput: () => bids() });
  const quick = (text: string, to: () => number) => key(text, () => {
    slider.value = String(to());
    bids();
  }, true);
  const range = () => game.at?.may?.raise ?? null;
  /** What somebody would have to raise to for the middle to be worth so many times as much. */
  const pot = (times: number) => {
    const { state } = game;
    const { owes = 0 } = game.at?.may ?? {};
    const bet = game.at?.chair?.bet ?? 0;
    return bet + owes + ((state?.pot ?? 0) + owes) * times;
  };
  const amounts = h('div', { class: 'amounts' }, slider, h('div', { class: 'chips' }, quick('Least', () => range()![0]), quick('Half the pot', () => pot(0.5)), quick('The pot', () => pot(1)), quick('All in', () => Number(slider.max))));
  const much = () => stepped(Number(slider.value), range() ?? [0, 0]);
  const bids = () => {
    const it = range();
    if (!it) return;
    const to = much();
    const text = to === it[1] ? `All in, ${plain(to)}` : `${game.state!.chairs.some((c) => c?.bet) ? 'Raise to' : 'Bet'} ${plain(to)}`;
    raises.textContent = text;
    slider.setAttribute('aria-valuetext', plain(to));
  };
  const moves = h('div', { class: 'moves', hidden: true }, h('div', { class: 'row' }, folds, stays, raises), amounts);
  /** They have something new to look at. */
  let looking = 0;
  const look = () => {
    clearTimeout(looking);
    // Without `disabled`, because that would take the keys away from whoever has just reached one with the keyboard.
    for (const it of [folds, stays, raises]) it.setAttribute('aria-disabled', 'true');
    looking = window.setTimeout(() => {
      looking = 0;
      for (const it of [folds, stays, raises]) it.removeAttribute('aria-disabled');
    }, LOOK);
  };

  const deals = key('Deal', act(() => void game.at!.begin()));
  const buys = key('More chips', act(() => void game.at!.buy()));
  const rests = key('Sit this out', () => void game.at!.rest(!game.at!.chair?.away), true);
  const leaves = twice('Leave the table', 'Really? Your chips stay here', () => game.state?.phase === 'play' && !!game.at?.chair?.plays, async () => {
    const { at } = game;
    await at?.leave();
    // If nobody answers, they can go all the same. The chair is free again by itself after a while.
    if (!at?.chair || at.lost) game.join(null);
  });
  /** For whoever has no chair: back to where they can open a table of their own. */
  const goes = key('Look for another table', () => game.join(null), true);
  const others = h('div', { class: 'row' }, deals, buys, rests, leaves, goes);
  const chairs = h('ul', { class: 'chairs' });
  const link = invitation('A game of poker', () => game.at!.link, 'Whoever opens it can sit down, as long as there is a chair left. Everybody else can watch.');
  const saying = h('p', { class: 'saying' });
  link.el.append(saying);
  const lately = h('ol', { class: 'lately' });
  const table = h('div', { class: 'stack', hidden: true }, mine, moves, others, chairs, link.el, h('details', null, h('summary', null, 'What has happened'), lately));

  const { el: heard, here: listens } = switched();
  // Whoever has come by a link reads who is there, and right below that they can sit down.
  fill(body, status, problem, hurry, door, table, heard,
    keys([['F', 'Fold'], ['C', 'Check or call'], ['R', 'Raise to what the slider says'], ['↑ ↓', 'Raise more or less'], ['D', 'Deal']]),
    h('details', { class: 'ranking' }, h('summary', null, 'What beats what'), h('ol', null, RANKING.map(([title, cards, what]) => h('li', null, h('b', null, title), example(cards), h('span', null, what))))),
    h('details', null, h('summary', null, 'How a hand goes'),
      h('p', null, `Everybody gets two cards that nobody else can see. Before that, two of them have put in the blinds, ${plain(BIG / 2)} and ${plain(BIG)} chips, so that there is something to play for. The button shows who has dealt. It goes around the table, and the blinds go with it.`),
      h('p', null, 'Then the cards in the middle come, three at first, then one, then another one. They belong to everybody. Before the first ones and after each time, everybody can put in more, go along with it, or give up their cards.'),
      h('p', null, 'If there is more than one left in the end, the best five out of seven win: your two and the five in the middle. You can win without that, if everybody else has given up.'),
      h('p', null, `You have ${THINK / 1000} seconds to decide. Whoever does not answer sits out until they come back, and after ten minutes their chair is free again. Whoever sits down once more gets the chips they had.`)),
    h('p', { class: 'source' }, 'The cards are shuffled and dealt by the server, with dice that nobody can predict, and it only sends you the ones you may see. A table goes away by itself a day after the last card.'));

  /* Keeping it up to date ----------------------------------------------------------------------- */

  const call = caller(body, 'Your turn.');
  let version = '';
  let turn = false;
  /** What they have decided about last, and at which table. */
  let step = '';
  const show = () => {
    const { at, state, problem: trouble } = game;
    const chair = at?.chair ?? null;
    const held = document.activeElement;
    problem.hidden = !trouble;
    problem.textContent = trouble;

    table.hidden = !state;
    door.hidden = !!chair || (!!at && !state && !trouble);
    opens.hidden = coding.hidden = !!state;
    opens.disabled = game.opening;
    goOn.hidden = !game.left;
    const free = state?.chairs.includes(null) ?? false;
    sits.hidden = !state;
    // Whoever only watches has nothing to do here, until somebody gets up.
    joining.hidden = !!state && !free;
    call(!!at?.may);
    status.hidden = !state;
    if (!state || !at) return;
    const now = `${state.table} ${state.version} ${state.me} ${game.turning} ${!!at.may}`;
    if (now === version) return;
    version = now;

    say(status, game.turning ? 'Nobody has anything left to decide. Here come the last cards.' : standing(state));
    const cards = chair?.cards ?? [];
    mine.hidden = !cards.length || !!chair?.folded;
    if (!mine.hidden) {
      const what = game.turning ? '' : holding(state);
      fill(mine, 'You hold ', shown(cards), state.board.length > 0 && !game.turning && [', and the table shows ', shown(state.board)], what && `. That is ${what}`, '.');
    }

    moves.hidden = !at.may;
    if (at.may) {
      const { owes, raise } = at.may;
      const about = `${state.table} ${state.step}`;
      stays.textContent = owes ? (owes >= chair!.chips ? `All in, ${plain(owes)}` : `Call ${plain(owes)}`) : 'Check';
      raises.hidden = amounts.hidden = !raise;
      if (raise && step !== about) {
        slider.min = String(raise[0]);
        // The last step is as long as it has to be.
        slider.max = String(raise[0] + Math.ceil((raise[1] - raise[0]) / STEP) * STEP);
        slider.value = String(raise[0]);
      }
      bids();
      if (step !== about) look();
      if (!turn && !document.hidden) sound('ten', 0.35);
      step = about;
    }
    turn = !!at.may;

    const able = state.chairs.filter((c) => c && c.chips && !c.away).length;
    deals.hidden = !(chair && state.phase === 'before' && able > 1 && !chair.away);
    buys.hidden = !(chair && !chair.chips && !(state.phase === 'play' && chair.plays) && !game.turning);
    leaves.hidden = !chair;
    goes.hidden = !!chair;
    rests.hidden = !(chair && chair.chips);
    rests.textContent = chair?.away ? 'I’m back' : 'Sit this out';
    rests.classList.toggle('quiet', !chair?.away);
    link.show(!!chair && free);
    saying.textContent = `Or tell them the code: ${spelled(state.table).toUpperCase()}`;

    fill(chairs, state.chairs.map((c, i) => c && h('li', { class: i === state.turn ? 'turn' : '' }, h('b', null, c.name), ' ', h('span', null, plain(c.chips)),
      h('i', null, [i === state.me && 'you', i === state.button && state.phase !== 'before' && 'dealer', c.bet > 0 && `${plain(c.bet)} in front`, c.folded && 'folded', c.away && !c.plays && 'sits out', state.phase === 'over' && !game.turning && c.plays && state.won.some((w) => w.cards.length) && c.cards.length > 0 && handName(best([...c.cards, ...state.board]).worth)].filter(Boolean).join(', ')))));
    const me = chair?.name ?? '';
    fill(lately, (game.turning ? state.news.filter((n) => n.what !== 'wins') : state.news).slice().reverse().map((n) => h('li', null, told(n, me))));

    // Whoever has just pressed a key that is gone now goes on with the next thing there is.
    if (held && body.contains(held) && held.closest('[hidden]')) [stays, deals, link.el.querySelector('button')!, rests, name].find((it) => it.offsetParent)?.focus({ preventScroll: true });
  };
  game.hear(show);

  const tick = () => {
    const { at, state } = game;
    const left = at?.may && state ? Math.ceil(at.left) : 0;
    say(hurry, left > 0 && left <= 12 ? 'You have ten seconds left.' : '');
  };
  let ticking = 0;
  const pressed = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input:not([type="range"], [readonly]), textarea, dialog')) return;
    const k = e.key.toLowerCase();
    const it = { f: folds, c: stays, r: raises, d: deals }[k];
    if (it?.offsetParent) {
      e.preventDefault();
      // Whoever holds it down means it once.
      if (!e.repeat) it.click();
    } else if ((k === 'arrowup' || k === 'arrowdown') && slider.offsetParent && e.target !== slider) {
      e.preventDefault();
      slider.value = String(Number(slider.value) + (k === 'arrowup' ? BIG : -BIG));
      bids();
    }
  };
  show();
  return {
    here(on) {
      clearInterval(ticking);
      if (on) {
        listens();
        listen();
        addEventListener('keydown', pressed);
        ticking = window.setInterval(tick, 1000);
        show();
      } else removeEventListener('keydown', pressed);
    },
  };
}
