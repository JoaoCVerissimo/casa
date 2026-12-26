import type { Desk, Hand } from '../../casa/desk';
import { choice, field, fill, h, key } from '../../casa/dom';
import { match } from '../chess/match';
import { BISHOP, from, KING, KNIGHT, nameOf, PAWN, QUEEN, ROOK, to, type Side } from '../chess/rules';
import { LEVELS } from '../chess/think';
import { listen, open, switched } from '../sounds';
import { keys, news, say, toTable, twice } from './kit';

const NAMES: Record<number, string> = { [PAWN]: 'pawn', [KNIGHT]: 'knight', [BISHOP]: 'bishop', [ROOK]: 'rook', [QUEEN]: 'queen', [KING]: 'king' };
const colour = (side: number) => (side > 0 ? 'white' : 'black');

export function mount({ body }: Desk): Hand {
  const game = match();
  const status = news();
  const sound = switched();

  let side: 'white' | 'black' = game.side === 1 ? 'white' : 'black';
  const level = choice('How well the house plays', LEVELS.map(({ id, name }) => [id, name] as const), game.level, (v) => (game.level = v), true);
  const sides = choice('Your side in the next game', [['white', 'White'], ['black', 'Black']], side, (v) => (side = v), true);
  const again = twice('New game', 'Really? This one will be gone', () => game.written.length > 1 && !game.ended, () => {
    game.fresh((side === 'white' ? 1 : -1) as Side);
    toTable(body);
  });
  const back = key('Take it back', () => {
    game.back();
    toTable(body);
  }, true);

  const into = choice('A pawn on the last row becomes a', [[String(QUEEN), 'Queen'], [String(ROOK), 'Rook'], [String(BISHOP), 'Bishop'], [String(KNIGHT), 'Knight']], String(game.into), (v) => (game.into = Number(v)), true);

  /* For whoever would rather write than point. */
  const text = h('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'Nf3', autocapitalize: 'off' });
  const wrong = h('p', { class: 'problem', role: 'alert', hidden: true });
  const write = h('form', {
    onsubmit: (e: SubmitEvent) => {
      e.preventDefault();
      open();
      const m = game.mine ? game.game.read(text.value.trim()) : null;
      const why = m !== null ? '' : game.ended ? 'This game is over.' : game.mine ? `“${text.value.trim()}” is not a move right now.` : 'It is not your turn yet.';
      wrong.hidden = !why;
      wrong.textContent = why;
      text.classList.toggle('wrong', !!why);
      if (m === null) return;
      text.value = '';
      game.play(m);
    },
  }, h('div', { class: 'row written' }, field('Your move, in letters', text), h('button', { type: 'submit', class: 'key' }, 'Play it')), wrong);

  /* The board once more, for the keyboard and for screen readers. Where somebody is on it can be seen on the table. */
  const board = h('div', { class: 'aside', role: 'grid', 'aria-label': 'The board' });
  /** The squares, the way they lie in front of the visitor: from left to right, and the furthest row first. */
  const squares: { at: number; el: HTMLButtonElement }[] = [];
  const layOut = () => {
    squares.length = 0;
    fill(board, Array.from({ length: 8 }, (_, row) => h('div', { role: 'row' }, Array.from({ length: 8 }, (_, i) => {
      const at = game.side === 1 ? (7 - row) * 16 + i : row * 16 + 7 - i;
      const el = h('button', { type: 'button', role: 'gridcell', tabIndex: -1 });
      el.addEventListener('focus', () => game.lookAt(at));
      el.addEventListener('blur', () => game.lookAt(null));
      el.addEventListener('click', () => {
        open();
        game.touch(at);
      });
      squares.push({ at, el });
      return el;
    }))));
    // The king is a good place to begin.
    squares[60]!.el.tabIndex = 0;
  };
  board.addEventListener('keydown', (e) => {
    const i = squares.findIndex(({ el }) => el === e.target);
    const [x, y] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [0, 0];
    if (i < 0 || !(x || y)) return;
    e.preventDefault();
    const [col, row] = [(i % 8) + x!, Math.floor(i / 8) + y!];
    if (col < 0 || col > 7 || row < 0 || row > 7) return;
    squares[i]!.el.tabIndex = -1;
    const next = squares[row * 8 + col]!.el;
    next.tabIndex = 0;
    next.focus({ preventScroll: true });
  });

  const list = h('ol', { class: 'moves', 'aria-label': 'All moves so far' });

  let seen = 0;
  const show = () => {
    if (seen !== game.side) {
      seen = game.side;
      layOut();
    }
    const { ended, written, last, game: now } = game;
    const said = written.at(-1) ?? '';
    const theirs = last !== null && now.turn === game.side;
    say(status, game.problem ? '' : ended === 'mate' ? (now.turn === game.side ? `${said} Checkmate. The house wins this one.` : `${said} Checkmate. You win.`)
      : ended === 'stalemate' ? 'Nobody can move any more, and nobody is in check. It is a draw.'
      : ended === 'repetition' ? 'The same position for the third time. It is a draw.'
      : ended === 'fifty' ? 'Fifty moves without a pawn and without taking anything. It is a draw.'
      : ended === 'material' ? 'Nobody has enough left to win. It is a draw.'
      : game.thinking ? 'The house is thinking.'
      : theirs ? `The house plays ${said}${game.checked === null ? '.' : ', and you are in check.'} Your move.`
      : 'You begin.');
    problem.hidden = !game.problem;
    problem.textContent = game.problem;
    back.disabled = !game.canGoBack;
    const may = game.picked === null ? [] : game.goes(game.picked).map(to);
    for (const { at, el } of squares) {
      const piece = now.board[at]!;
      el.setAttribute('aria-label', `${nameOf(at)}, ${piece ? `${colour(piece)} ${NAMES[Math.abs(piece)]}` : 'empty'}${game.picked === at ? ', picked up' : may.includes(at) ? ', can go here' : ''}`);
      el.setAttribute('aria-selected', String(game.picked === at));
    }
    // It only matters once a pawn is about to get there.
    const row = game.side === 1 ? 6 : 1;
    into.el.hidden = !game.game.moves().some((m) => game.mine && now.board[from(m)] === PAWN * game.side && from(m) >> 4 === row);
    if (list.dataset.many !== String(written.length) || list.dataset.last !== said) {
      Object.assign(list.dataset, { many: String(written.length), last: said });
      fill(list, Array.from({ length: Math.ceil(written.length / 2) }, (_, i) => h('li', null, h('span', null, written[i * 2]), written[i * 2 + 1] ? h('span', null, written[i * 2 + 1]) : null)));
      list.hidden = !written.length;
    }
  };
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });

  body.append(status, problem, into.el, board, h('div', { class: 'row' }, back, again, sound.el), level.el, sides.el, write, list,
    keys([['Tab', 'to the board, and on to the rest'], ['← ↑ ↓ →', 'from square to square'], ['Enter', 'picks a piece up, and puts it down']]));
  game.hear(show);
  show();
  return {
    here(on) {
      if (!on) return;
      sound.here();
      listen();
      void game.answer();
    },
  };
}
