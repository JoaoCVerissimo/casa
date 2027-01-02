/** A workout that is going on: what to do now, for how long, and what comes next. */
import { Awake } from '../../casa/awake';
import { fill, h, key } from '../../casa/dom';
import { keep } from '../../casa/keep';
import type { News } from '../desk';
import { Clock, cues } from '../training/clock';
import type { Entry } from '../training/diary';
import { exercise, isId, type Id } from '../training/exercises';
import { type Plan, type Step } from '../training/session';
import { Flaps } from './flaps';
import { alone, Inked, otherWay } from './inked';
import { hush, say, settings, sound, training } from './noise';
import { how } from './row';
import { clocked, heavy, many, needs, PHASES, SIDES } from './words';

/** What is kept, so that nothing is lost when the phone rings, or the page gets closed. */
interface Kept {
  plan: Plan | null;
  /** How many seconds of the plan are over, and how many it really took. */
  at: number;
  ran: number;
  /** Which steps were really done. */
  worked: number[];
  when: number;
}
const kept = keep<Kept>('run', { plan: null, at: 0, ran: 0, worked: [], when: 0 }, 'gym');
/** After this long nobody goes on where they stopped. */
const STALE = 6 * 3_600_000;

/** A workout somebody stopped in the middle of. */
export function halfway(): { plan: Plan; left: number } | null {
  const { plan, at, when } = kept;
  // It may be from before some exercise got another name.
  if (!plan || Date.now() - when > STALE || !plan.steps.every((s) => isId(s.id))) return null;
  const left = plan.steps.reduce((sum, s) => sum + s.seconds, 0) - at;
  return left > 5 ? { plan, left } : null;
}
export const forget = (): void => void (kept.plan = null);

const now = () => performance.now() / 1000;

export class Run {
  private phase = h('strong');
  private where = h('span');
  private total = h('span', { class: 'total' });
  private flaps = new Flaps();
  private before = h('small');
  private name = h('h3');
  private tips = h('div', { class: 'tips' });
  /** For when the coach is not there to show it. */
  private figure?: Inked;
  private way = h('div', { class: 'way', 'aria-hidden': 'true' });
  private news = h('p', { class: 'aside', 'aria-live': 'polite' });
  private pause = key('Pause', () => this.toggle());
  private keys = h('div', { class: 'keys' }, key('Back', () => this.jump('back'), true), this.pause, key('Skip', () => this.jump('skip'), true));
  private question = h('div', { class: 'stack question', hidden: true });
  private sounds = h('div', { class: 'low' });
  private stopKey = key('Stop', () => this.ask(), true);
  readonly el = h('div', { class: 'run', hidden: true },
    h('p', { class: 'head' }, h('span', null, this.phase, ' ', this.where), this.total),
    this.flaps.el,
    h('div', { class: 'now' }, this.before, this.name, this.tips),
    this.way,
    this.keys,
    this.question,
    this.sounds,
    this.news,
  );

  private plan!: Plan;
  private clock: Clock | null = null;
  /** Up to where there is something to hear already. */
  private planned = 0;
  private worked = new Set<number>();
  private ran = 0;
  private last = 0;
  /** When somebody last set it going. */
  private since = 0;
  /** The step it is in, and the one that is on the sheet. */
  private step = 0;
  private shown = -1;
  private timer = 0;
  /** Nobody touches the screen for a while, and it has to stay on. */
  private awake = new Awake();

  constructor(private tell: (news: News) => void, private weigh: (id: Id) => number | undefined, private over: (entry: Entry | null, whole: boolean) => void) {
    document.addEventListener('visibilitychange', () => {
      if (!this.running) return;
      this.beat();
    });
    addEventListener('pagehide', () => this.clock && this.save());
    // Before anybody else hears it. The house would go one room up.
    addEventListener('keydown', (e) => this.press(e), true);
  }

  get on(): boolean {
    return !!this.clock;
  }
  get running(): boolean {
    return !!this.clock?.running;
  }

  /** Begins, or goes on where it stopped. Somebody has to have clicked something, or it stays silent. */
  begin(plan: Plan, again = false): void {
    this.plan = plan;
    this.clock = new Clock(plan.steps, now, again ? kept.at : 0);
    this.worked = new Set(again ? kept.worked : []);
    this.ran = again ? kept.ran : 0;
    this.step = this.clock.index;
    this.shown = -1;
    this.question.hidden = true;
    this.keys.hidden = this.el.hidden = false;
    this.sounds.append(settings, this.stopKey);
    // The whole workout as one stripe: dark for work, light for rest.
    const { long, starts } = this.clock;
    const stops = plan.steps.map(({ phase, side }, i) => {
      const [a, b] = [starts[i]!, starts[i + 1]!].map((t) => ((t / long) * 100).toFixed(3));
      const ink = phase === 'work' ? (side === 'left' ? 'var(--work)' : 'var(--also)') : phase === 'warm' || phase === 'cool' ? 'var(--ends)' : 'var(--rest)';
      return `${ink} ${a}% ${b}%`;
    });
    this.way.style.setProperty('--stripe', `linear-gradient(90deg, ${stops.join(', ')})`);
    this.go();
    this.pause.focus({ preventScroll: true });
  }

  /** On it goes. */
  go(): void {
    const { clock } = this;
    if (!clock || clock.running) return;
    this.question.hidden = true;
    this.keys.hidden = false;
    sound.open();
    training.on = true;
    this.last = this.since = now();
    this.planned = clock.at;
    clock.start();
    this.pause.textContent = 'Pause';
    this.figure?.play();
    this.el.classList.remove('paused');
    this.awake.on = true;
    this.beat();
  }

  /** Stands still until somebody says otherwise. */
  hold(): void {
    const { clock } = this;
    if (!clock?.running) return;
    this.count();
    clock.stop();
    clearTimeout(this.timer);
    training.on = false;
    hush();
    this.pause.textContent = 'Go on';
    this.figure?.rest();
    this.el.classList.add('paused');
    this.awake.on = false;
    this.save();
    this.show();
    this.news.textContent = 'Paused';
  }

  toggle(): void {
    if (this.running) this.hold();
    else this.go();
  }

  private jump(how: 'skip' | 'back'): void {
    const { clock } = this;
    if (!clock) return;
    this.count();
    // Before the clock moves, because a browser may take its time to stop talking.
    hush();
    const { id, phase } = clock.step;
    clock[how]();
    // Whoever leaves something out leaves out the other side of it as well. What was left out never counts, however much of it was done.
    if (how === 'skip') while (!clock.over && clock.step.id === id && clock.step.phase === phase) clock.skip();
    this.step = clock.over ? clock.steps.length : clock.index;
    if (clock.over) return this.finish();
    // From where the step begins, so that it is heard as well.
    this.planned = clock.starts[clock.index]!;
    this.save();
    if (clock.running) this.beat();
    else this.show();
  }

  /** Keeps track of what has gone by since the last time. */
  private count(): void {
    const clock = this.clock!;
    if (clock.running) {
      this.ran += now() - this.last;
      this.last = now();
    }
    const to = clock.over ? clock.steps.length : clock.index;
    for (let i = this.step; i < to; i++) if (clock.steps[i]!.phase === 'work') this.worked.add(i);
    this.step = to;
  }

  private beat = (): void => {
    clearTimeout(this.timer);
    const { clock } = this;
    if (!clock?.running) return;
    this.count();
    if (clock.over) return this.finish();
    // Sounds are planned ahead, so they come on time whatever else the browser is busy with. When nobody looks it is hardly ever asked, so then a lot further.
    if (sound.awake) {
      const until = clock.at + (document.hidden ? 70 : 2.4);
      for (const { at, cue } of cues(clock, this.planned, until)) sound.play(cue, at - clock.at);
      this.planned = Math.max(this.planned, until);
    } else this.planned = clock.at;
    this.show();
    // Right after the number has changed. In the beginning it waits until there is something to hear.
    const next = (clock.left % 1 || 1) * 1000 + 6;
    this.timer = window.setTimeout(this.beat, !sound.awake && now() - this.since < 1.5 ? Math.min(60, next) : next);
  };

  private show(): void {
    const clock = this.clock!;
    const { index, step } = clock;
    const left = Math.ceil(clock.left - 0.004);
    this.flaps.set(left);
    this.total.textContent = `${clocked(Math.ceil(clock.long - clock.at - 0.004))} left`;
    this.way.style.setProperty('--at', `${((1 - clock.at / clock.long) * 100).toFixed(3)}%`);
    const paused = !clock.running;
    this.phase.textContent = paused ? 'Paused' : PHASES[step.phase];
    const { rounds } = this.plan.blocks[step.block ?? 0]!;
    const round = step.round === undefined ? '' : `Round ${step.round + 1} of ${rounds}`;
    this.where.textContent = round;
    this.tell({ time: { phase: step.phase, left, round: step.round === undefined ? '' : `${step.round + 1}/${rounds}`, paused } });
    if (index === this.shown) return;
    const first = this.shown < 0;
    this.shown = index;
    this.turn(step, first);
  }

  /** Something else begins. */
  private turn(step: Step, first: boolean): void {
    const { id, phase, side, back } = step;
    const it = exercise(id);
    const before = this.clock!.steps[this.shown - 1];
    const other = phase !== 'rest' && before?.id === id && before.phase === phase;
    const next = this.clock!.steps[this.shown + 1];
    const with_ = needs([id]);
    const kg = it.needs?.includes('dumbbells') ? this.weigh(id) : undefined;
    this.el.closest<HTMLElement>('.sheet')!.dataset.phase = phase;
    const waits = phase === 'ready' || phase === 'rest';
    this.before.textContent = [
      phase === 'ready' ? 'First' : phase === 'rest' ? 'Next' : side ? SIDES[side] : back ? 'The other way round' : '',
      waits && with_ && `with ${with_}`,
      kg && heavy(id, kg),
      phase === 'rest' && next?.side && `${SIDES[next.side].toLowerCase()} first`,
    ].filter(Boolean).join(', ');
    this.name.textContent = it.name;
    fill(this.tips, phase === 'ready' && this.shopping(), how(id, !this.plan.wish.impact));
    const towards = side ?? next?.side;
    this.tell({ show: id, side: towards, back });
    if (alone()) {
      if (!this.figure) this.tips.before(h('div', { class: 'drawn' }, (this.figure = new Inked(id, 300, 230)).el));
      this.figure.show(id, otherWay(id, towards), back);
      this.figure.play();
    }
    const which = side ? `, ${SIDES[side].toLowerCase()}` : back ? ', the other way round' : '';
    training.now = phase === 'ready' ? `Get ready. First: ${it.name}.` : phase === 'rest' ? `Rest. Next: ${it.name}${next?.side ? `, ${SIDES[next.side].toLowerCase()} first` : ''}.` : `${it.name}${which}.`;
    // Once more when it begins, because a rest is long enough to forget it. But only the name, there is no time to listen to more.
    say(!other ? training.now : back ? 'The other way round.' : 'Other side.');
    this.news.textContent = waits ? training.now : `${it.name}${which}, ${step.seconds} seconds`;
    if (!first) this.save();
  }

  /** What to get before it begins. */
  private shopping(): HTMLElement | false {
    const all = needs(this.plan.steps.map((s) => s.id));
    return !!all && h('p', null, `You need ${all} today.`);
  }

  /** Really? */
  private ask(): void {
    this.hold();
    const entry = this.entry();
    const sets = Object.values(entry.sets).reduce((a, b) => a + b, 0);
    if (!sets) return this.leave(null);
    fill(this.question,
      h('p', null, `Stop here? You did ${many(sets, 'set')} in ${many(entry.minutes, 'minute')}.`),
      h('div', { class: 'row' }, key('Write it down', () => this.leave(entry)), key('Throw it away', () => this.leave(null), true), key('Go on', () => {
        this.go();
        this.pause.focus({ preventScroll: true });
      }, true)),
    );
    this.question.hidden = false;
    this.keys.hidden = true;
    this.question.querySelector('button')!.focus();
  }

  private entry(): Entry {
    const { plan, worked } = this;
    const sets: Entry['sets'] = {};
    // One side is half a set, and half a set is none.
    for (const i of worked) {
      const { id, side } = plan.steps[i]!;
      sets[id] = (sets[id] ?? 0) + (side ? 0.5 : 1);
    }
    for (const id of Object.keys(sets) as Id[]) {
      sets[id] = Math.floor(sets[id]!);
      if (!sets[id]) delete sets[id];
    }
    return { at: new Date().toISOString(), zone: plan.wish.zone, minutes: Math.max(1, Math.round(this.ran / 60)), planned: plan.wish.minutes, sets };
  }

  private finish(): void {
    this.count();
    const entry = this.entry();
    this.leave(Object.keys(entry.sets).length ? entry : null, true);
  }

  private leave(entry: Entry | null, whole = false): void {
    clearTimeout(this.timer);
    this.clock = null;
    training.on = false;
    forget();
    this.awake.on = false;
    this.el.hidden = true;
    delete this.el.closest<HTMLElement>('.sheet')!.dataset.phase;
    this.tell({ time: null });
    this.over(entry, whole);
  }

  private save(): void {
    const clock = this.clock!;
    kept.at = clock.at;
    kept.ran = this.ran;
    kept.worked = [...this.worked];
    kept.when = Date.now();
    if (kept.plan !== this.plan) kept.plan = this.plan;
  }

  private press(e: KeyboardEvent): void {
    if (!this.on || !this.el.closest('.here') || !this.question.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    const on = e.target as Element;
    const done = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    if (e.key === 'Escape' && this.running) {
      this.hold();
      done();
    } else if (e.key === ' ' && !on.closest('button, input, select, a, summary, [role="slider"]')) {
      this.toggle();
      done();
    } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !on.closest('input, select, [role="slider"]')) {
      this.jump(e.key === 'ArrowRight' ? 'skip' : 'back');
      done();
    }
  }
}
