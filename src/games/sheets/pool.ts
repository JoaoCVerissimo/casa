import type { Desk, Hand } from '../../casa/desk';
import { field, fill, h, key, STACKED } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { chances, tried, type Chance } from '../pool/chances';
import { left, plays, wanted } from '../pool/eight';
import { match, type Match } from '../pool/match';
import { listen, open, switched } from '../sounds';
import { honours } from './best';
import { keys, news, say, toTable } from './kit';
import { told } from './pool.words';
import { company } from './together';

/** The pockets, the way somebody at the table sees them: from the long side, or from the short one on a phone. */
const POCKETS = {
  wide: ['near left', 'near right', 'near middle', 'far left', 'far right', 'far middle'],
  tall: ['far left', 'near left', 'middle left', 'far right', 'near right', 'middle right'],
} as const;
const DEG = Math.PI / 180;

/** How things are, once everybody has come to rest. */
function words({ news, stage, shots, over, with: table, frame }: Match): string {
  if (stage === 'watch') return 'Here comes their shot.';
  if (stage === 'roll' || stage === 'meet') return '';
  if (table) return table.state && frame ? told(table.state, frame) : 'One moment.';
  return news || (over ? `The table is empty after ${shots} shots.` : shots ? 'Your shot.' : 'Aim, and break them up.');
}
/** The numbers below: how many shots somebody has needed, or how many everybody still has to put down. */
function numbers({ shots, many, best, balls, frame, with: table }: Match): (readonly [string, string | number])[] {
  if (!table) return [['Shots', shots], ['Left', many], ...(best ? [['Fewest', best] as const] : [])];
  if (!frame?.kind) return [['Left', many]];
  const { seat } = table;
  const count = (kind: 1 | -1) => left(balls, kind) || 'the 8';
  return ([1, -1] as const).map((it) => [seat ? (plays(frame, seat) === it ? 'Yours' : 'Theirs') : 'Left', it] as const)
    .sort(([a], [b]) => Number(b === 'Yours') - Number(a === 'Yours'))
    .map(([whose, it]) => [`${whose}, ${it === 1 ? 'plain' : 'striped'}`, count(it)]);
}

export function mount({ body }: Desk): Hand {
  const game = match();
  const status = news();
  const sound = switched();
  const figures = h('dl', { class: 'figures' });

  /* How hard, and the shot itself. Whoever holds the button draws the cue back, and whoever only presses it plays as hard as the slider says. */
  const power = h('input', { type: 'range', class: 'level plain', min: '2', max: '100', step: '1', value: '50' });
  power.addEventListener('input', () => (game.power = Number(power.value) / 100));
  const play = h('button', { type: 'button', class: 'key large' }, 'Play');
  let since = 0;
  const hold = (e: Event) => {
    open();
    since = e.timeStamp;
    game.draw();
  };
  const release = (e: Event) => {
    if (game.stage !== 'draw') return;
    if (e.timeStamp - since < 180) {
      game.rest();
      game.shoot(Number(power.value) / 100);
    } else game.shoot();
  };
  play.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    play.setPointerCapture(e.pointerId);
    hold(e);
  });
  play.addEventListener('pointerup', release);
  play.addEventListener('pointercancel', () => game.rest());
  play.addEventListener('contextmenu', (e) => e.preventDefault());
  // Enter, and whatever reads the page aloud, only know about clicks.
  play.addEventListener('click', (e) => {
    if (e.detail || game.stage !== 'aim') return;
    open();
    game.shoot(Number(power.value) / 100);
  });

  const turn = (by: number) => game.aim(game.way + by * DEG);
  const hair = (text: string, by: number) => {
    const it = key(text, () => turn(by), true);
    return it;
  };

  /* Where the tip meets the ball. */
  const tip = h('span');
  const across = h('input', { type: 'range', min: '-100', max: '100', step: '5', value: '0', 'aria-label': 'Where the tip meets the ball, from left to right' });
  const up = h('input', { type: 'range', min: '-100', max: '100', step: '5', value: '0', 'aria-label': 'Where the tip meets the ball, from low to high' });
  const ball = h('div', { class: 'tip' }, tip, h('div', { class: 'aside' }, across, up));
  for (const it of [across, up]) it.addEventListener('input', () => game.spin(Number(across.value) / 100, Number(up.value) / 100));
  const touch = (e: PointerEvent) => {
    const { left, top, width } = ball.getBoundingClientRect();
    const [x, y] = [((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / width) * 2];
    // Close to the middle means the middle.
    game.spin(Math.abs(x) < 0.09 ? 0 : x / 0.86, Math.abs(y) < 0.09 ? 0 : y / 0.86);
  };
  ball.addEventListener('pointerdown', (e) => {
    ball.setPointerCapture(e.pointerId);
    touch(e);
  });
  ball.addEventListener('pointermove', (e) => e.buttons && touch(e));

  /* For whoever cannot see the table, or has no idea where to begin. */
  const help = h('select', null);
  let easy: Chance[] = [];
  let asked = '';
  const look = () => {
    const now = game.free ? `${game.with?.table ?? ''} ${game.with?.moves.length ?? game.shots} ${game.many}` : game.with && !game.mine ? 'waits' : '';
    if (!now || now === asked) return;
    asked = now;
    help.disabled = now === 'waits';
    // Whoever has to wait would only read about somebody else's shots.
    if (help.disabled) return fill(help, h('option', { value: '' }, 'Once it is your shot'));
    const may = game.frame && wanted(game.frame, game.frame.turn);
    easy = chances(game.balls).filter((c) => !may || may.includes(c.ball)).slice(0, 8);
    const names = matchMedia(STACKED).matches ? POCKETS.tall : POCKETS.wide;
    fill(help, h('option', { value: '' }, easy.length ? 'Choose a ball' : 'Nothing goes straight in from here'), easy.map((c, i) => h('option', { value: String(i) }, `The ${c.ball}, ${names[c.pocket]}`)));
    help.disabled = !easy.length;
  };
  help.addEventListener('change', () => {
    const it = easy[Number(help.value)];
    if (!help.value || !it || !game.free) return;
    const shot = tried(game.balls, it);
    game.spin(0, 0);
    game.power = shot.power;
    game.aim(shot.way);
    toTable(body);
  });

  const again = twice('New game', 'Really? This one will be gone', () => game.shots > 0 && !game.over, () => {
    game.fresh();
    toTable(body);
  });
  /** With somebody else. Whoever invites them breaks, and the other one does so the next time. */
  const two = company(game, body, { what: 'A game of pool', mine: 'Your shot.', alone: 'Play alone', seat: () => 1 });

  const best = honours({
    title: 'The fewest shots',
    done: () => (!game.with && game.over ? game.proof : null),
  });

  const row = h('div', { class: 'row shot' },
    h('div', { class: 'power' }, field('How hard', power)),
    play);

  /** Whether somebody else is at the table. */
  let twos = false;
  const how = h('div', { class: 'row' }, h('div', { class: 'field' }, h('span', { class: 'name' }, 'Where the tip meets it'), ball), h('div', { class: 'field' }, h('span', { class: 'name' }, 'A hair to the'), h('div', { class: 'row chips' }, hair('left', 0.12), hair('right', -0.12))), field('Aim for me', help));

  const show = () => {
    const { with: table } = game;
    say(status, game.problem && !table?.state ? '' : words(game));
    fill(figures, numbers(game).map(([name, n]) => h('div', null, h('dt', null, name), h('dd', null, n))));
    if (game.stage === 'draw') power.value = String(Math.round(game.drawn * 100));
    else if (document.activeElement !== power) power.value = String(Math.round(game.power * 100));
    play.disabled = !game.free && game.stage !== 'draw';
    // Whoever only watches has nothing to aim with.
    row.hidden = how.hidden = game.over || (!!table && !table.seat);
    again.hidden = !!table;
    if (!!table !== twos) best.look((twos = !!table) ? null : 'pool');
    else best.show();
    two.show();
    tip.style.translate = `${game.side * 26}px ${-game.high * 26}px`;
    if (document.activeElement !== across) across.value = String(Math.round(game.side * 100));
    if (document.activeElement !== up) up.value = String(Math.round(game.high * 100));
    look();
  };

  /** The keyboard plays as well, unless somebody is busy with something on the sheet. */
  const press = (e: KeyboardEvent) => {
    const { target } = e;
    if (e.metaKey || e.ctrlKey || e.altKey || (target instanceof Element && target.closest('input, select, textarea, button, a, summary'))) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      turn((e.key === 'ArrowLeft' ? 1 : -1) * (e.shiftKey ? 0.06 : 0.7));
    } else if (e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) hold(e);
    } else if (e.key === 'Escape' && game.stage === 'draw') {
      e.preventDefault();
      e.stopPropagation();
      game.rest();
    }
  };
  const lift = (e: KeyboardEvent) => {
    if (e.key === ' ' && game.stage === 'draw' && document.activeElement !== play) release(e);
  };

  const [sit, more, ...others] = two.keys;
  body.append(status, two.problem, two.link, row, figures, how,
    h('div', { class: 'row' }, sit, more, again, others, sound.el), best.el,
    h('p', { class: 'source by-mouse' }, 'Point where the white one should go. Hold to draw the cue back, and let go to play.'),
    h('p', { class: 'source by-touch' }, 'Drag on the table to aim. Hold Play to draw the cue back, and let go.'),
    keys([['← →', 'aim, and with Shift only a hair'], ['Space', 'hold it to draw the cue back, and let go'], ['Esc', 'not this one']]));
  game.hear(show);
  show();
  return {
    here(on) {
      if (on) {
        sound.here();
        listen();
        game.arrive();
        if (!game.with) best.look('pool');
        document.addEventListener('keydown', press, true);
        document.addEventListener('keyup', lift, true);
      } else {
        game.depart();
        document.removeEventListener('keydown', press, true);
        document.removeEventListener('keyup', lift, true);
      }
    },
  };
}
