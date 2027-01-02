import { fill, h, key, svg } from '../../casa/dom';
import { scales, type Hindsight } from '../chess/hindsight';
import type { Match } from '../chess/match';
import { open } from '../sounds';
import { colour, numbered, standing, why, written } from './chess.words';

/** How the scales tipped, as a picture: what white has is pale, and it goes up. */
function drawn(svgEl: SVGSVGElement, many: number, found: Hindsight | null): void {
  const all = found?.worth ?? [0];
  const y = (worth: number) => (50 - scales(worth) * 46).toFixed(1);
  // At both ends it goes on a little, as far as the slide is wide.
  const line = [`-${many} ${y(all[0]!)}`, ...all.map((it, i) => `${i} ${y(it)}`), `${many * 2} ${y(all.at(-1)!)}`].join('L');
  svgEl.setAttribute('viewBox', `0 0 ${many} 100`);
  fill(svgEl, svg('path', { d: `M${line}V100H-${many}Z` }), svg('line', { x1: -many, x2: many * 2, y1: 50, y2: 50 }),
    found?.moments.map(({ at }) => svg('line', { class: 'turned', x1: at + 1, x2: at + 1, y1: 0, y2: 100 })));
}

/** Everything on the sheet for whoever looks back at a game that is over. `up` brings them to the board, if that is somewhere else. */
export function lookingBack(game: Match, up: () => void): { el: HTMLElement; key: HTMLButtonElement; says(): string; show(): void } {
  const go = (step: () => number) => () => {
    open();
    game.looking?.go(step());
  };
  const now = () => game.looking?.step ?? 0;
  const [first, before, next, last] = [
    key('Start', go(() => 0), true), key('Back', go(() => now() - 1), true), key('On', go(() => now() + 1), true), key('End', go(() => Infinity), true),
  ];
  const picture = svg('svg', { preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const slide = h('input', { type: 'range', class: 'level', min: '0', step: '1', 'aria-label': 'Where in the game', oninput: () => game.looking?.go(Number(slide.value)) });
  const bar = h('progress', { max: 1, 'aria-label': 'How far the house is' });
  const stop = key('Stop', () => game.looking?.stop(), true);
  const think = key('Go through it', () => void game.looking?.think(), true);
  const wait = h('div', { class: 'row' }, stop);
  const working = h('div', { class: 'bar' }, h('span', null, 'The house goes through it once more. You can look around meanwhile.'), bar, wait);
  const problem = h('p', { class: 'problem', role: 'alert', hidden: true });
  const verdict = h('p', { role: 'status' });
  const moments = h('ol', { class: 'moments', 'aria-label': 'Where it turned' });
  const honest = h('p', { class: 'source' }, 'The house looks further ahead here than it does while it plays, but it is no grandmaster. It sees what is lost within a few moves, and not what somebody gives away for something that only comes much later.');
  const leave = key('Done looking', () => {
    game.lookBack(false);
    begin.focus({ preventScroll: true });
  });
  const begin = key('Look back at it', () => {
    open();
    game.lookBack(true);
    up();
    slide.focus({ preventScroll: true });
  });
  const el = h('section', { class: 'past', hidden: true, 'aria-label': 'Looking back' },
    h('div', { class: 'steps' }, first, before, next, last), h('div', { class: 'scales' }, picture, slide), working, problem, verdict, moments, honest, h('div', { class: 'row' }, leave, think));

  /** What is drawn and written down already. */
  let [shown, heard]: [object | null, object | null] = [null, null];
  const show = () => {
    const { looking } = game;
    begin.hidden = !game.canLookBack;
    el.hidden = !looking;
    if (!looking) return;
    if (heard !== looking) {
      // It has its own news, and the board does not have to hear all of it.
      heard = looking;
      looking.hear(() => game.looking === looking && show());
    }
    const { moves, step, share, found, instead, wrong } = looking;
    if (shown !== (found ?? looking)) {
      shown = found ?? looking;
      slide.max = String(moves.length);
      drawn(picture, moves.length, found);
      fill(moments, found?.moments.map((it) => h('li', null,
        h('p', null, why(it, moves)),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'key quiet', onclick: () => (looking.go(it.at + 1), up()) }, numbered(it.at, written(moves, it.at, it.played))),
          h('button', { type: 'button', class: 'key quiet', onclick: () => (looking.better(it), up()) }, `Show me ${written(moves, it.at, it.better)}`)))));
    }
    slide.value = String(step);
    slide.setAttribute('aria-valuetext', says());
    first!.disabled = before!.disabled = step === 0 && !instead;
    next!.disabled = last!.disabled = step === moves.length && !instead;
    working.hidden = share === null;
    if (share !== null) bar.value = share;
    think.hidden = share !== null || !!found;
    problem.hidden = !wrong;
    problem.textContent = wrong;
    moments.hidden = !found?.moments.length;
    honest.hidden = !found;
    const many = found?.moments.length ?? 0;
    const text = !found ? '' : !many ? 'There is no move that I would call a mistake.' : many === 1 ? 'It turned at one move.' : 'These are the moves that mattered most.';
    if (verdict.textContent !== text) verdict.textContent = text;
    for (const [i, li] of [...moments.children].entries()) li.toggleAttribute('data-now', found!.moments[i]!.at === step - 1);
  };

  const says = (): string => {
    const { moves, step, instead, found } = game.looking!;
    if (instead) return `${numbered(instead.at, written(moves, instead.at, instead.better))} would have been better for ${colour(instead.at)}.`;
    const how = found ? ` ${standing(found.worth[step]!)}` : '';
    return step ? `${numbered(step - 1, written(moves, step - 1, moves[step - 1]!))}, by ${colour(step - 1)}.${how}` : `Before the first move.${how}`;
  };
  return { el, key: begin, says, show };
}
