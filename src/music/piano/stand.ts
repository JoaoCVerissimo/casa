import { calmly, choice, field, fill, h, key, tick, type Choice } from '../../casa/dom';
import { deck } from '../player/deck';
import { barsIn, remark, verdict, wants } from './follow.ts';
import { hub } from './hub';
import { short, written } from './notes.ts';
import { Practise, type End, type Way, type Wish } from './practise';
import { draw, type Page } from './print/draw';
import { engrave } from './print/staff.ts';
import { handsOf, numberOf, steps, type Hands, type Score, type Step } from './score.ts';
import { known, likes } from './settings';
import { spoken } from './words.ts';

/** What the music stand needs to know about what is on it. */
export interface On {
  /** `the piece`, or `this one`. Nothing gets remembered about what has no name. */
  id?: string;
  title: string;
  score: Score;
  /** It is about time, so it begins with the beat. */
  beat?: boolean;
  /** Somebody has come to the end of it, and well. */
  done?(): void;
}
/** What is below the page, and always in sight. */
export interface Dock {
  say(text: string, how?: 'well' | 'wrong'): void;
  /** Which finger goes on which key. */
  hint(fingers: ReadonlyMap<number, number | undefined>): void;
  el: HTMLElement;
}

const HANDS = [['both', 'Both'], ['right', 'Right'], ['left', 'Left']] as const;
const upper = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** A piece on the music stand, with everything one needs to practise it. */
export class Stand {
  readonly el: HTMLElement;
  private paper = h('div', { class: 'paper', tabIndex: -1 });
  private result = h('div', { class: 'result', role: 'status' });
  private page!: Page;
  private practise: Practise;
  private go: HTMLButtonElement;
  private hear: HTMLButtonElement;
  private way: Choice<'wait' | 'beat'>;
  private hands?: Choice<Hands>;
  private from: HTMLSelectElement;
  private to: HTMLSelectElement;
  private again: HTMLInputElement;
  private speed: HTMLInputElement;
  private wish: Wish;
  private all: Step[] = [];
  private seen = new ResizeObserver(() => this.print());
  private wide = 0;
  /** Which line of the page somebody is at. */
  private line = -1;

  constructor(private on: On, private dock: Dock, private ear: () => boolean) {
    const { score } = on;
    const both = score.right.length > 0 && score.left.length > 0;
    const last = score.bars.length - 1;
    this.wish = { hands: both ? 'both' : score.right.length ? 'right' : 'left', pace: both ? 0.7 : 1, from: 0, to: last, again: false, click: true, other: true };
    const { wish } = this;
    const change = () => this.stop();

    this.way = choice<'wait' | 'beat'>('How', [['wait', 'Wait for me'], ['beat', 'With the beat']], on.beat ? 'beat' : 'wait', change, true);
    if (both) this.hands = choice<Hands>('Hands', HANDS, 'both', (v) => {
      wish.hands = v;
      other.el.hidden = v === 'both';
      change();
      this.print(true);
    }, true);
    const bars = (at: number) => h('select', { onchange: () => this.bars(Number(this.from.value), Number(this.to.value)) }, score.bars.map((_, i) => h('option', { value: String(i), selected: i === at }, String(numberOf(score, i)))));
    [this.from, this.to] = [bars(0), bars(last)];
    const tempo = h('output');
    this.speed = h('input', { type: 'range', class: 'level', min: '0.3', max: '1.3', step: '0.05', value: String(wish.pace) });
    const pace = () => {
      wish.pace = Number(this.speed.value);
      tempo.textContent = `${Math.round(wish.pace * score.speed)} beats a minute`;
      this.speed.setAttribute('aria-valuetext', tempo.textContent);
    };
    this.speed.addEventListener('input', () => (pace(), change()));
    pace();
    const other = tick('I play the other hand for you', true, (v) => ((wish.other = v), change()));
    other.el.hidden = true;
    const again = tick('Over and over', false, (v) => ((wish.again = v), change()));
    this.again = again.box;
    this.go = key('Begin', () => (this.practise.way && this.practise.way !== 'hear' ? this.stop('Stopped. Begin again whenever you like.') : this.start(this.way.value)));
    this.go.classList.add('large');
    this.hear = key('Hear it first', () => (this.practise.way === 'hear' ? this.stop('') : this.start('hear')), true);

    this.practise = new Practise(score, {
      at: (moment, step) => this.at(moment, step),
      count: (number) => dock.say(number === 1 ? 'One' : ['', '', 'Two', 'Three', 'Four', 'Five', 'Six'][number]!),
      right: ({ hand, at }, how) => {
        this.page.instead(hand, at, null);
        this.page.mark(hand, at, how);
      },
      wrong: (played, step) => {
        if (!step) return;
        const { missing } = this.practise;
        dock.say(remark(played, missing, likes.names), 'wrong');
        const near = [...missing].sort((a, b) => Math.abs(a.key - played) - Math.abs(b.key - played))[0]!;
        this.page.instead(near.hand, step.at, written(played, near.pitch.shift < 0));
      },
      missed: ({ hand, at }) => this.page.mark(hand, at, 'missed'),
      over: (end) => this.over(end),
    });

    this.el = h('div', { class: 'stand stack' },
      this.paper,
      h('div', { class: 'row main' }, this.go, this.hear),
      this.result,
      h('div', { class: 'row' }, this.way.el, this.hands?.el),
      h('div', { class: 'row speeds' }, field(['Speed', tempo], this.speed)),
      score.bars.length > 2 && h('div', { class: 'row some' }, field('From bar', this.from), field('to bar', this.to), again.el),
      h('div', { class: 'ticks' }, tick('Metronome', true, (v) => ((wish.click = v), change())).el, other.el, score.bars.length > 2 ? null : again.el),
      h('details', { class: 'spoken' }, h('summary', null, 'The notes in words'), h('ol', null, spoken(score, likes.names).map(({ bar, lines }) => h('li', null, h('b', null, bar ? `Bar ${bar}. ` : 'Before the first bar. '), lines.join(' '))))),
    );
    this.seen.observe(this.paper);
  }
  /** It is on the sheet now. */
  open(): void {
    this.print(true);
    this.ready();
  }
  close(): void {
    this.practise.close();
    this.seen.disconnect();
  }
  stop(says?: string): void {
    this.practise.stop();
    this.shows(null);
    this.page?.clean();
    if (says === undefined) this.ready();
    else this.dock.say(says);
  }
  /** What to do when nothing is going on. */
  private ready(): void {
    this.mine();
    const first = this.all[0];
    this.next(first);
    this.dock.say(first ? `It begins with ${wants(first, likes.names, this.wish.hands === 'both')}.` : '');
  }
  private mine(): void {
    this.all = steps(this.on.score, this.wish.hands).filter((s) => s.bar >= this.wish.from && s.bar <= this.wish.to);
  }

  private print(anyway = false): void {
    const wide = this.paper.clientWidth;
    if (!wide || (!anyway && Math.abs(wide - this.wide) < 4)) return;
    this.wide = wide;
    const { score, title } = this.on;
    const gap = wide < 480 ? 7.4 : 9.4;
    const sheet = engrave(score, { width: wide / gap, fingers: likes.fingers, ...(likes.letters && { name: (p) => short(p, likes.names) }) });
    const hands = handsOf('both').filter((hand) => score[hand].length);
    this.page = draw(sheet, gap, `${title}: ${score.bars.length} bars for ${hands.length > 1 ? 'both hands' : `the ${hands[0]} hand`}. They are below in words.`);
    this.page.el.dataset.hands = this.wish.hands;
    fill(this.paper, this.page.el);
    this.line = -1;
  }

  private bars(from: number, to: number): void {
    // Whoever takes the end to before the beginning wants that one bar.
    [this.wish.from, this.wish.to] = [Math.min(from, to), Math.max(from, to)];
    [this.from.value, this.to.value] = [String(this.wish.from), String(this.wish.to)];
    this.stop();
  }
  private start(way: Way): void {
    // To stop it, a record player has to be there, and it would get built just for that.
    if (deck.playing) deck.stop();
    fill(this.result);
    this.page.clean();
    this.mine();
    this.practise.ear = this.ear();
    this.practise.start(way, this.wish);
    this.shows(way);
    if (way === 'hear') this.dock.say('I play it for you once.');
    else {
      // From here on the keys belong to the piano. On a button, the space bar would be a button as well.
      this.paper.focus({ preventScroll: true });
      if (way === 'beat') this.next(this.all[0]);
    }
    if (this.all[0]) this.follow(this.all[0].at);
  }
  private shows(way: Way | null): void {
    this.go.textContent = way && way !== 'hear' ? 'Stop' : 'Begin';
    this.hear.textContent = way === 'hear' ? 'Stop' : 'Hear it first';
  }

  /** Lays the marks on the keys that come next. */
  private next(step: Step | undefined, missing = step?.strokes ?? []): void {
    const shown = likes.marks ? missing : [];
    hub.wanted = shown.map((s) => s.key);
    this.dock.hint(new Map(shown.map((s) => [s.key, s.finger])));
  }
  private at(moment: number | null, step: Step | null): void {
    this.page.at(moment);
    if (!step) return;
    const { way } = this.practise;
    if (way === 'wait') {
      const { missing } = this.practise;
      this.next(step, missing);
      this.dock.say(`${upper(wants({ ...step, strokes: missing }, likes.names, this.wish.hands === 'both'))}.`);
    } else if (way === 'beat') {
      const i = this.all.findIndex((s) => s.at === step.at);
      if (!i) this.dock.say('');
      this.next(this.all[i + 1]);
    }
    this.follow(step.at);
  }
  /** Keeps the line somebody is at in sight. */
  private follow(moment: number): void {
    const now = this.page.lineOf(moment);
    if (!now || now.line === this.line) return;
    this.line = now.line;
    const scroller = this.el.closest<HTMLElement>('.place');
    const box = this.page.el.getBoundingClientRect();
    if (!scroller || !box.height) return;
    const [top, bottom] = [box.top + now.top * box.height, box.top + now.bottom * box.height];
    const high = scroller.getBoundingClientRect().top + 24;
    const low = this.dock.el.getBoundingClientRect().top - 8;
    if (top >= high && bottom <= low) return;
    scroller.scrollBy({ top: top - high, behavior: calmly() ? 'auto' : 'smooth' });
  }

  private over(end: End): void {
    const { score, id } = this.on;
    const { wish } = this;
    if (!wish.again) this.shows(null);
    if (end.way === 'hear') {
      this.dock.say('Now you.');
      return this.next(this.all[0]);
    }
    const name = (bar: number) => numberOf(score, bar);
    const says: string[] = [];
    let weak: number[];
    let well: boolean;
    if (end.way === 'wait') {
      weak = [...end.slips].sort(([, a], [, b]) => b - a).slice(0, 4).map(([bar]) => bar).sort((a, b) => a - b);
      well = !weak.length;
      says.push(well ? 'All of it, and not one wrong key.' : `You got to the end. ${upper(barsIn(weak.map(name)))} took more than one try.`);
      if (well) says.push(this.way.value === 'wait' ? 'Now try it with the beat.' : '');
    } else {
      const { count } = end.timed;
      says.push(...verdict(end.timed, name));
      weak = end.timed.weak;
      well = !count.wrong && count.right >= count.all * 0.9;
    }
    this.dock.say(says[0]!, well ? 'well' : undefined);
    const offers: HTMLButtonElement[] = [];
    if (!wish.again && weak.length && weak.length < score.bars.length) {
      const [a, b] = [weak[0]!, Math.min(score.bars.length - 1, Math.max(weak[0]! + 1, weak[1] ?? 0))];
      offers.push(key(`Only ${barsIn([...new Set([name(a), name(b)])])}, over and over`, () => {
        this.again.checked = wish.again = true;
        this.bars(a, b);
        this.start(this.way.value);
      }, true));
    }
    if (!wish.again && end.way === 'beat' && well && wish.pace < 1) offers.push(key('A little faster', () => {
      this.speed.value = String(Math.min(1, wish.pace + 0.1));
      this.speed.dispatchEvent(new Event('input'));
      this.start('beat');
    }, true));
    fill(this.result, h('p', null, says.filter(Boolean).join(' ')), offers.length > 0 && h('div', { class: 'row' }, offers));
    this.next(this.all[0]);
    const whole = wish.from === 0 && wish.to === score.bars.length - 1;
    if (id) {
      const was = known.pieces[id];
      const pace = end.way === 'beat' && whole && well && wish.hands === 'both' ? Math.max(was?.pace ?? 0, wish.pace) : was?.pace;
      // Only the bars that were played can have got better.
      const others = (was?.weak ?? []).filter((n) => n < name(wish.from) || n > name(wish.to));
      known.pieces = { ...known.pieces, [id]: { when: new Date().toISOString(), ...(pace && { pace }), weak: [...new Set([...others, ...weak.map(name)])].sort((a, b) => a - b) } };
    }
    if (whole) this.on.done?.();
  }
}
