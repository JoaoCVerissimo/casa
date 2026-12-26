import { calmly, h, svg } from '../../../casa/dom';
import type { Picture } from './ink';

export interface Player {
  el: HTMLElement;
  /** The picture has just been opened. If somebody likes things to move, it begins by itself, but only once. */
  begin(): void;
  stop(): void;
}

const sign = (d: string) => svg('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }, svg('path', { d }));
const [PLAY, STOP, BACK, ON] = ['M5 2.5v15l12-7.5z', 'M4 3.5h4v13H4zM12 3.5h4v13h-4z', 'M14.5 3 5 10l9.5 7z', 'M5.5 3 15 10l-9.5 7z'];

/** A picture that moves, what there is to say about it, and a way to go through it at one's own pace. */
export function player(picture: Picture, about: string): Player {
  const { steps } = picture;
  const starts = steps.map((_, i) => steps.slice(0, i).reduce((sum, s) => sum + s.long, 0));
  const long = starts.at(-1)! + steps.at(-1)!.long;
  let [step, seconds] = [0, 0];
  /** Until where it runs: to the end of this step, or to the end of all of them. */
  let until: 'step' | 'end' | null = null;
  let [frame, last] = [0, 0];

  picture.el.setAttribute('role', 'img');
  picture.el.setAttribute('aria-label', about);
  const says = h('p', { class: 'says' });
  const play = h('button', { type: 'button', class: 'key', onclick: () => (until === 'end' ? stop() : run('end')) });
  const go = (by: 1 | -1) => h('button', { type: 'button', class: 'key quiet', 'aria-label': by > 0 ? 'The next step' : 'The step before', onclick: () => turn(step + by) }, sign(by > 0 ? ON : BACK));
  const [less, more] = [go(-1), go(1)];
  const bar = h('input', { type: 'range', class: 'level plain', min: '0', max: long.toFixed(2), step: '0.01', 'aria-label': 'How far the picture is' });
  bar.addEventListener('input', () => {
    stop();
    const at = Number(bar.value);
    step = Math.max(0, starts.findLastIndex((s) => s <= at));
    seconds = at - starts[step]!;
    show();
  });
  // A hundredth of a second would be a very small step. With the keyboard, it goes from one to the next.
  bar.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    const to = by ? step + by : { Home: 0, End: steps.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    turn(to);
  });

  const show = () => {
    picture.at(step, seconds);
    const { say } = steps[step]!;
    // Whoever listens hears it when they go there themselves. While it runs, it would only talk over the page.
    says.setAttribute('aria-live', until === 'end' ? 'off' : 'polite');
    if (says.textContent !== say) says.textContent = say;
    const now = starts[step]! + seconds;
    bar.value = String(now);
    bar.style.setProperty('--at', String(now / long));
    bar.setAttribute('aria-valuetext', `Step ${step + 1} of ${steps.length}. ${say}`);
    const over = step === steps.length - 1 && seconds >= steps[step]!.long;
    const [d, name] = until === 'end' ? [STOP, 'Stop'] : [PLAY, over ? 'Once more' : 'Play'];
    if (play.dataset.now !== name) {
      play.dataset.now = name;
      play.replaceChildren(sign(d), name);
    }
    less.disabled = step === 0;
    more.disabled = step === steps.length - 1;
  };
  const tick = (now: number) => {
    // Whoever looks at something else for a while does not want to have missed it.
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    seconds += dt;
    const { long: whole, still } = steps[step]!;
    if (until === 'step' && seconds >= still) {
      seconds = whole;
      until = null;
    } else if (seconds >= whole) {
      if (step < steps.length - 1) [step, seconds] = [step + 1, seconds - whole];
      else {
        seconds = whole;
        until = null;
      }
    }
    show();
    if (until) frame = requestAnimationFrame(tick);
  };
  function stop(): void {
    cancelAnimationFrame(frame);
    until = null;
    show();
  }
  function run(to: 'step' | 'end'): void {
    if (step === steps.length - 1 && seconds >= steps[step]!.long) [step, seconds] = [0, 0];
    cancelAnimationFrame(frame);
    until = to;
    last = performance.now();
    show();
    frame = requestAnimationFrame(tick);
  }
  function turn(to: number): void {
    if (to < 0 || to >= steps.length) return;
    const held = document.activeElement;
    // Back means: how it was then. On means: show me.
    const on = to > step && !calmly();
    [step, seconds] = [to, on ? 0 : steps[to]!.long];
    if (on) run('step');
    else stop();
    // A button that has nothing left to do lets go of the keyboard.
    if (held === less && less.disabled) more.focus();
    if (held === more && more.disabled) less.focus();
  }

  const one = steps.length === 1;
  const el = h('figure', { class: 'picture' },
    h('div', { class: 'print' }, picture.el),
    h('figcaption', null, says, h('div', { class: 'row' }, !one && less, play, !one && more, bar)));
  // Without any movement, a picture is worth most when everything has happened.
  seconds = calmly() ? steps[0]!.long : 0;
  show();
  let begun = false;
  return {
    el,
    begin() {
      if (begun || calmly()) return;
      begun = true;
      run('end');
    },
    stop,
  };
}
