import type { Desk, Hand } from '../../casa/desk';
import { fill, h, key } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { called, rank, suit, type Card } from '../../games/patience/rules';
import { keys, news, say, toTable } from '../../games/sheets/kit';
import { caller, invitation } from '../../games/sheets/together';
import { listen, open, sound, switched } from '../../games/sounds';
import { ORDER, worth } from '../sueca/round';
import { many } from '../sueca/words';
import { card, corner } from '../table/cards';
import { doorTo } from '../table/door';
import { spelled } from '../table/wire';
import { nameNow } from './evening';
import { HOUSE, THINK } from './game';
import { host } from './host';
import { DRAWS, HAND, MATCH, SEATS, slots } from './round';
import { left, nameOf, score, standingOf, told } from './words';

const FACES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const face = (c: Card) => FACES[rank(c)]!;

/** What stands next to the table: whose turn it is, one's own cards to play from here as well, and the rules. */
export function mount({ body }: Desk): Hand {
  const game = host();
  const act = (what: () => void) => () => {
    open();
    what();
    toTable(body);
  };

  const door = doorTo(game, nameNow(), (name) => {
    toTable(body);
    void game.at!.sit(name);
  }, () => toTable(body));

  /* At the table ---------------------------------------------------------------------------------- */

  const status = news();
  /** Only for whoever listens instead of looking: there is not much time left. */
  const hurry = h('p', { class: 'aside', role: 'status' });
  /** Why a card does not go. */
  const refused = h('p', { class: 'problem', role: 'alert', hidden: true });

  const play = (c: Card) => {
    open();
    const { state, may } = game;
    if (may.includes(c)) return game.play(c);
    if (!state) return;
    refused.textContent = state.chairs[state.me]?.away ? 'The house plays for you until you are back.' : 'It is not your turn yet.';
    refused.hidden = false;
  };
  /** One's own cards, in the same places as on the table. A new one goes where the last one has been. */
  const mine = h('ul', { class: 'hand', 'aria-label': 'Your cards' });
  const places = Array.from({ length: HAND }, () => {
    const place = { c: -1, key: h('button', { type: 'button', onclick: () => play(place.c) }), li: h('li', { hidden: true }) };
    place.li.append(place.key);
    return place;
  });
  fill(mine, places.map(({ li }) => li));

  const deals = key('Deal', act(() => void game.at!.begin()));
  const rests = key('Let the house play for me', () => void game.at!.rest(!game.at!.chair?.away), true);
  const leaves = twice('Leave the table', 'Really? The house gets your cards', () => game.state?.phase === 'play', async () => {
    const { at } = game;
    await at?.leave();
    // If nobody answers, they can go all the same. The chair is free again by itself after a while.
    if (!at?.chair || at.lost) game.join(null);
  });
  /** For whoever has no chair: back to where they can open a table of their own. */
  const goes = key('Look for another table', () => game.join(null), true);
  const others = h('div', { class: 'row' }, deals, rests, leaves, goes);

  const pile = h('p', { class: 'before pile' });
  const stands = h('p', { class: 'score' });
  const chairs = h('ul', { class: 'teams', 'aria-label': 'Who plays' });
  const before = h('p', { class: 'before' });
  const link = invitation('A game of Bisca', () => game.at!.link, 'Whoever opens it plays against you, even in the middle of a round. Until then, the house does.');
  const saying = h('p', { class: 'saying' });
  link.el.append(saying);
  const lately = h('ol', { class: 'lately' });
  const table = h('div', { class: 'stack', hidden: true }, mine, refused, pile, before, others, stands, chairs, link.el, h('details', null, h('summary', null, 'What has happened'), lately));

  const { el: heard, here: listens } = switched();
  const [ace, seven] = [ORDER[0], ORDER[1]];
  fill(body, status, door.problem, hurry, door.el, table, heard,
    keys([['1 – 3', 'Play the card in that place'], ['D', 'Deal']]),
    h('details', { class: 'worth' }, h('summary', null, 'What the cards are worth'),
      h('p', null, 'From the strongest to the weakest, in every suit. The seven is the second best, and the jack beats the queen.'),
      h('ol', null, ORDER.slice(0, 5).map((r) => h('li', null, corner(FACES[r]!, 1), ` ${many(worth(13 + r), 'point')}`)), h('li', null, ORDER.slice(5).map((r) => corner(FACES[r]!, 1)), ' nothing')),
      h('p', null, `That makes 30 in each suit, and 120 in all. There are no eights, nines and tens. Whoever catches a seven with the ace of the same suit gets ${worth(ace) + worth(seven)} at once.`)),
    h('details', null, h('summary', null, 'How a round goes'),
      h('p', null, 'Both get three cards. The next one is turned over: its suit is trumps. It lies under all the others, so it is the last one that gets drawn, and everybody knows which one that will be.'),
      h('p', null, 'Whoever has not dealt leads. The other one answers with any card they like. Two cards of the same suit: the stronger one takes the trick. Two different ones: the first one takes it, unless the second one is a trump.'),
      h('p', null, 'Whoever has taken it draws a card first, then the other one does, and then they lead the next trick. Once the stock is gone, they play the last three cards without drawing.'),
      h('p', null, `More than 60 points win the game. With 60 each, nobody has won. The first one with ${MATCH} games wins the match, and both take turns to deal. Points are all there is to win in here.`),
      h('p', null, `If somebody else is there, you have ${THINK / 1000} seconds for a card. After that, the house plays for you until you come back. If you play with nobody but the house, take all the time you want.`)),
    h('details', null, h('summary', null, 'If you know it a little differently'),
      h('p', null, 'There are about as many ways to play Bisca as there are cafés. At this table, it goes like this:'),
      h('ul', { class: 'house-rules' },
        h('li', null, 'Everybody has three cards, and not seven or nine.'),
        h('li', null, 'Nobody ever has to follow suit, to beat a card or to play a trump. That also goes for the last three cards.'),
        h('li', null, 'Nobody can swap the card that was turned over, not for the two and not for the seven.'),
        h('li', null, 'The seven is worth ten points and comes right after the ace.')),
      h('p', null, 'If you have a few minutes to learn it: keep your aces and sevens until you can catch something with them, and do not spend a large trump on a small trick.')),
    h('p', { class: 'source' }, 'The cards are shuffled and dealt by the server, and it only sends you your own. The house does not know any more than you would in its chair: it imagines how the other cards could lie, a few dozen times, and plays whatever turns out best. In the last three tricks it has counted, as you could have. The rules are the ones of “Bisca de Três” on ', h('a', { href: 'https://www.pagat.com/aceten/bisca.html' }, 'Pagat'), '.'));

  /* Keeping it up to date ----------------------------------------------------------------------- */

  const call = caller(body, 'Your turn.');
  let version = '';
  let turn = false;
  let sits = '';
  const show = () => {
    const { at, state } = game;
    const chair = at?.chair ?? null;
    const held = document.activeElement;
    const inside = body.contains(held);
    door.show(state?.chairs.includes(null) ?? false);
    table.hidden = status.hidden = !state;
    const { may, over, now, hand, got, shown, swept, full, done, table: round } = game;
    call(!!may.length);
    if (!state || !at) return;
    const about = `${state.table} ${state.version} ${state.me} ${shown} ${swept} ${at.sending}`;
    if (about === version) return;
    version = about;
    refused.hidden = true;

    say(status, standingOf(state, { round, now, mine: may.length > 0, full, swept, drawn: swept > 0 && swept <= DRAWS ? got[HAND + swept - 1] : undefined, over, done }));
    const playing = state.phase !== 'before';
    const lies = playing ? slots(got, round.plays.filter((c) => got.includes(c))) : [];
    places.forEach((it, i) => {
      const c = lies[i];
      it.li.hidden = c === undefined;
      if (c !== undefined && c !== it.c) {
        it.c = c;
        it.key.setAttribute('aria-label', called(c));
        fill(it.key, corner(face(c), suit(c)));
      }
      // Without `disabled`, so that everybody can still find out what they have.
      it.key.setAttribute('aria-disabled', String(c === undefined || !may.includes(c)));
    });
    mine.hidden = !playing || !hand.length;
    if (may.length && !turn && !document.hidden) sound('ten', 0.35);
    turn = may.length > 0;

    pile.hidden = !playing || over;
    pile.textContent = playing ? left(state.trump, swept) : '';
    const last = now.tricks.filter((t) => t.cards.length === SEATS).at(-1);
    before.hidden = !last || over;
    if (last) fill(before, 'The last trick: ', last.cards.map((c) => card(face(c), suit(c), called(c))), `, to ${nameOf(state, last.winner)}.`);

    deals.hidden = !(chair && state.phase === 'before' && !chair.away);
    leaves.hidden = !chair;
    // Before the first card, there is nothing to play for anybody.
    rests.hidden = !chair || (state.phase === 'before' && !chair.away);
    goes.hidden = !!chair;
    rests.textContent = chair?.away ? 'I’m back' : 'Let the house play for me';
    rests.classList.toggle('quiet', !chair?.away);
    link.show(!!chair && state.chairs.includes(null));
    saying.textContent = `Or tell them the code: ${spelled(state.table).toUpperCase()}`;

    // How a round has gone counts once everybody has seen it.
    const early = state.phase === 'over' && !over;
    stands.hidden = early || !state.round;
    if (!early) stands.textContent = score(state);
    const near = Math.max(0, state.me);
    // Only if somebody has come or gone, or whoever is about to press one of these keys would lose it all the time.
    const seats = JSON.stringify([state.me, state.bound, state.chairs, state.dealer, state.phase === 'before', state.matches]);
    if (seats !== sits) fill(chairs, [near, 1 - near].map((i) => {
      const c = state.chairs[i];
      const free = !c && !chair?.away && (state.bound < 0 || state.bound === i);
      const matches = state.matches[i as 0 | 1];
      const notes = [i === state.me && 'you', i === state.dealer && playing && 'dealer', c?.away && 'away, so the house plays'].filter(Boolean).join(', ');
      const sit = () => (chair ? void at.sit(chair.name, { seat: i }) : door.calls((name) => void at.sit(name, { seat: i }))());
      return h('li', null,
        h('span', { class: c ? '' : 'free' }, c?.name ?? HOUSE[i]!), notes && h('i', null, notes),
        matches > 0 && h('span', { class: 'won' }, many(matches, 'match', 'matches')),
        free && h('button', { type: 'button', class: 'key quiet tight', 'aria-label': `Sit here instead of ${HOUSE[i]!.replace('The', 'the')}`, onclick: act(sit) }, 'Sit here'));
    }));
    sits = seats;
    const me = chair?.name ?? '';
    fill(lately, state.news.slice().reverse().map((n) => h('li', null, told(n, me))));

    // Whoever has just played a card, or pressed a key that is gone now, goes on with the next thing there is.
    if (!inside || (body.contains(held) && !held!.closest('[hidden]'))) return;
    [...places.map((it) => it.key), deals, link.el.querySelector('button')!, rests, door.name].find((it) => it.offsetParent)?.focus({ preventScroll: true });
  };
  game.hear(show);

  const tick = () => {
    const left = game.may.length ? Math.ceil(game.at!.left) : 0;
    say(hurry, left > 0 && left <= 12 ? 'You have ten seconds left.' : '');
  };
  let ticking = 0;
  const pressed = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input:not([readonly]), textarea, dialog')) return;
    const k = e.key.toLowerCase();
    const it = /^[1-3]$/.test(k) ? places[Number(k) - 1]!.key : k === 'd' ? deals : undefined;
    if (!it?.offsetParent) return;
    e.preventDefault();
    if (!e.repeat) it.click();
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
