import type { Desk, Hand } from '../../casa/desk';
import { fill, h } from '../../casa/dom';
import { twice } from '../../casa/twice';
import { play } from '../pinball/play';
import { BALLS } from '../pinball/rules';
import { listen, open, switched } from '../sounds';
import { honours } from './best';
import { keys, news, say, toTable } from './kit';

/** Which keys belong to which flipper. Whoever likes it better can play with both hands on the letters. */
const SIDES: Record<string, 0 | 1> = { ArrowLeft: 0, KeyZ: 0, ShiftLeft: 0, ArrowRight: 1, KeyM: 1, ShiftRight: 1 };

export function mount({ body }: Desk): Hand {
  const game = play();
  const status = news();
  const sound = switched();
  const figures = h('dl', { class: 'figures' });
  const title = () => body.closest('section')?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  const begin = () => {
    open();
    game.fresh();
    // Or the next press of the space bar would touch this button again, and not the plunger.
    title();
    toTable(body);
  };
  const again = twice('Play', 'Really? This one will be gone', () => game.on && game.score.points > 0, begin);
  again.classList.remove('quiet');

  const list = honours({
    title: 'The most points',
    done: () => (game.score.over ? { value: game.score.points, proof: () => [...game.log] } : null),
  });

  const show = () => {
    const { score, best, on } = game;
    say(status, game.news || (on ? '' : matchMedia('(hover: none)').matches ? 'The machine is on. Touch it to begin.' : 'The machine is on. It does not even want a coin.'));
    fill(figures, [['Points', score.points.toLocaleString('en-GB')], ...(on ? [['Ball', `${score.ball} of ${BALLS}`]] : []), ...(best ? [['Best', best.toLocaleString('en-GB')]] : [])].map(([name, n]) => h('div', null, h('dt', null, name), h('dd', null, n))));
  };

  const down = (e: KeyboardEvent) => {
    const { target } = e;
    if (e.metaKey || e.ctrlKey || e.altKey || (target instanceof Element && target.closest('input:not([type=checkbox]), select, textarea'))) return;
    const side = SIDES[e.code];
    const busy = target instanceof Element && target.closest('button, a, summary, input');
    if (side !== undefined) {
      if (e.key.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) game.flip(side, true);
    } else if (e.key === 'ArrowDown' || (e.key === ' ' && !busy)) {
      e.preventDefault();
      if (e.repeat) return;
      if (game.on) game.plunge(true);
      else if (e.key === ' ' && game.idle) begin();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) game.push(game.board.ball && game.board.ball.x > 0.23 ? -1 : 1);
    } else return;
    open();
  };
  const up = (e: KeyboardEvent) => {
    const side = SIDES[e.code];
    if (side !== undefined) game.flip(side, false);
    else if (e.key === 'ArrowDown' || e.key === ' ') game.plunge(false);
  };
  /** Nobody can play what they do not see. */
  const away = () => document.hidden && game.rest();

  body.append(status, figures, h('div', { class: 'row' }, again, sound.el), list.el,
    h('p', { class: 'source by-touch' }, 'Hold the machine to pull the plunger, and let go. After that, its left half is the left flipper, and its right half the right one.'),
    h('p', { class: 'source' }, 'Three lanes at the top make everything count more, up to five times. The star lights the hills, and then they count ten times as much. Six targets spell LISBOA, and whoever hits them all plays the same ball again.'),
    keys([['← →', 'the flippers. Z and M do the same'], ['Space', 'hold it to pull the plunger, and let go'], ['↑', 'pushes the machine. Too much of that, and it tilts']]));
  game.hear(() => {
    show();
    list.show();
  });
  show();
  return {
    here(on) {
      if (on) {
        sound.here();
        listen();
        list.look('pinball');
        document.addEventListener('keydown', down);
        document.addEventListener('keyup', up);
        document.addEventListener('visibilitychange', away);
        addEventListener('blur', lose);
      } else {
        document.removeEventListener('keydown', down);
        document.removeEventListener('keyup', up);
        document.removeEventListener('visibilitychange', away);
        removeEventListener('blur', lose);
      }
    },
  };
  /** Another window gets the keys now, so nobody would tell when they are let go. */
  function lose(): void {
    game.rest();
  }
}
