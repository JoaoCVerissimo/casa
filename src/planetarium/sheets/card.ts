import { h, key } from '../../casa/dom';
import { local, named, spot } from '../ground';
import { colourOf, type Figure } from '../sky/catalogue';
import { BODY, type Seen, wanderers, type Xyz } from '../sky/heaven';
import { AU, LIGHT } from '../sky/orbits';
import { figureStories, namedBy, starStories, wandererStories } from '../sky/stories';
import { look } from '../sky/telescope';
import { shapeAt, type Thing, type Things } from '../sky/things';
import { chance, type Course, course, type Night, raining, starAt } from '../sky/tonight';
import { bright, compass, delay, far, lightYears, setOut, tint } from '../words';

const HIGH = 156;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** What the clocks say there. */
export const time = (ms: number): string => local(ms, { hour: '2-digit', minute: '2-digit' });

/** "Cygnus, the Swan". Some of them have the same name in both languages. */
export const called = ({ latin, name }: Figure): string => (latin === name ? latin : `${latin}, ${name === 'Table Mountain' ? name : `the ${name}`}`);

/** The month in which something is highest at ten in the evening. */
export function month([x, y]: Xyz): string {
  const hours = (Math.atan2(y, x) * 12) / Math.PI;
  // On 20 March, the sun is where everybody begins to count. By ten in the evening, the sky has turned on by ten hours.
  const days = 79.5 + ((((hours - 10) % 24) + 24) % 24) * (365.25 / 24);
  return MONTHS[new Date(Date.UTC(2026, 0, 1 + days)).getUTCMonth()]!;
}

interface Does {
  /** Somebody wants to know about another one. */
  open(it: Thing): void;
  turn(): void;
  wait(at: number): void;
  leave(): void;
}

/** What there is to say about the one that somebody has touched. */
export class Card {
  private title = h('h3');
  private state = h('p', { class: 'state', role: 'status' });
  private pen = h('canvas');
  private says = h('figcaption');
  private lens = h('figure', { class: 'telescope' }, this.pen, this.says);
  private words = h('div', { class: 'stack' });
  private rows = h('dl');
  private later = key('', () => this.does.wait(this.best), true);
  private never = h('p');
  readonly el = h('div', { class: 'one stack', hidden: true }, h('div', null, key('← The whole sky', () => this.does.leave(), true)), this.title, this.state, this.words, this.lens, this.rows, this.never, h('div', { class: 'row' }, key('Turn to it', () => this.does.turn(), true), this.later));
  private on: Thing | null = null;
  private best = 0;
  /** From when until when what we know about its way across the sky holds. */
  private way: { it: Course; from: number; to: number } | null = null;
  private night: Night | null = null;

  constructor(private all: () => Things | null, private does: Does) {}

  show(it: Thing | null): void {
    this.on = it;
    this.way = this.night = null;
    this.el.hidden = !it;
    if (!it) return;
    this.title.textContent = it.kind === 'figure' ? called(it.figure) : it.name;
    const story = it.kind === 'planet' ? wandererStories[it.body] : it.kind === 'figure' ? figureStories[it.figure.latin] : starStories[it.name];
    this.words.replaceChildren(...[story, it.kind === 'figure' && namedBy(it.figure.latin)].filter((s) => !!s).map((s) => h('p', null, s as string)));
    this.lens.hidden = true;
  }

  /** Something with a name that leads somewhere. */
  private link(it: Thing): HTMLElement {
    return h('button', { type: 'button', class: 'word', onclick: () => this.does.open(it) }, it.kind === 'figure' ? called(it.figure) : it.name);
  }
  /** What the sun, the moon and the planets do changes all the time. Everything else stays as it is. */
  private facts(at: number, seen: Seen | undefined): [string, Node | string][] {
    const it = this.on!;
    if (it.kind === 'planet') {
      const { far: away, mag, way } = seen!;
      return [
        ['From here', far(away * AU)],
        ['Its light takes', delay(away * LIGHT)],
        ...(it.body === 'sun' || it.body === 'moon' ? [] : [['Brightness', bright(mag)] as [string, string]]),
        ['In front of', this.link(shapeAt(way))],
      ];
    }
    if (it.kind === 'figure') {
      const best = this.all()?.best(it.figure);
      const rain = raining(at)?.figure === it.figure.latin ? [['Tonight', 'Shooting stars seem to come from there']] as [string, string][] : [];
      return [...rain, ...(best ? [['Brightest star', this.link(best)] as [string, Node]] : []), ['Best seen in', `the evenings of ${month(it.way)}`]];
    }
    const { far: light, mag, hue } = it.star;
    const year = Number(local(at, { year: 'numeric' })) + Number(local(at, { month: 'numeric' })) / 12.5;
    return [
      ...(light ? [['From here', lightYears(light)], ['Its light set out', setOut(light, year)]] as [string, string][] : []),
      ['Brightness', bright(mag)],
      ['Colour', h('span', null, h('i', { class: 'hue', style: `background: rgb(${colourOf(hue).map((v) => Math.round(v * 255)).join(' ')})` }), tint(hue))],
      ['Belongs to', this.link(shapeAt(it.way))],
      ['Best seen in', `the evenings of ${month(it.way)}`],
    ];
  }

  /** The time has moved on. */
  tick(at: number, night: Night): void {
    const { on: it, title, state, lens, pen, says, rows, later, never } = this;
    if (!it || !title.isConnected) return;
    const ground = spot();
    const body = () => (it.kind === 'planet' ? BODY[it.body] : starAt(it.way));
    if (!this.way || at < this.way.from || at > this.way.to) {
      const c = course(body(), at, ground);
      this.way = { it: c, from: at, to: (c.up ? c.set : c.rise) ?? at + 43_200_000 };
      state.textContent = c.up
        ? c.set === null ? `From ${named(ground)}, it never goes down` : `Up until ${time(c.set)}`
        : c.rise === null ? `From ${named(ground)}, it never comes up` : `Below the horizon until ${time(c.rise)}`;
      state.className = `state ${c.up ? 'go' : ''}`;
      this.night = null;
    }
    const seen = it.kind === 'planet' ? wanderers(at, ground).find((s) => s.id === it.body) : undefined;
    if (night !== this.night) {
      this.night = night;
      const { rise, up, top, high, from } = this.way.it;
      const all = this.facts(at, seen);
      if (up || rise !== null) all.push(['Highest', `at ${time(top)}, ${Math.round(high)} degrees up in the ${compass(from)}`]);
      rows.replaceChildren(...all.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
      const mag = it.kind === 'planet' ? seen!.mag : it.kind === 'star' ? it.star.mag : 2;
      const best = it.id === 'sun' || (!up && rise === null) ? null : chance(body(), mag, night, ground);
      // That is only right to ten minutes, and there is a better answer already.
      this.best = !best ? 0 : Math.abs(best.at - top) < 900_000 ? top : best.at;
      never.hidden = it.id === 'sun' || !!best || (!up && rise === null);
      never.textContent = 'In this night, it is not to be seen: when it is dark, it is too low, or not there at all.';
    } else if (it.kind === 'planet') {
      // The rest of it stays the same for the whole night.
      this.facts(at, seen).forEach(([, v], i) => typeof v === 'string' && (rows.children[i * 2 + 1]!.textContent = v));
    }
    later.hidden = !this.best || Math.abs(at - this.best) < 900_000;
    later.textContent = `${this.best > at ? 'Wait until' : 'Go back to'} ${time(this.best)}`;
    if (it.kind !== 'planet') return;
    lens.hidden = false;
    const wide = lens.clientWidth || 500;
    const scale = Math.min(2, devicePixelRatio || 1);
    if (pen.width !== Math.round(wide * scale)) [pen.width, pen.height] = [Math.round(wide * scale), HIGH * scale];
    const g = pen.getContext('2d')!;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    const words = look(g, wide, HIGH, it.body, at, ground);
    lens.hidden = words === null;
    says.replaceChildren(h('b', null, 'Through a telescope. '), words ?? '');
  }
}
