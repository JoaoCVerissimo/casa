/** Writes amounts down the way a person would: ½ and not 0.4999, one egg and not 0.8 of it, and 1.25 kg instead of 1247 g. */
import { dense } from './dense';
import { freely, type Line, read } from './read';
import { core, idOf, named, type Tongue, type Unit, unitOf } from './words';

/** How somebody wants to have it: as it has been written, in grams and millilitres, or in cups and ounces. */
export type Way = 'as' | 'metric' | 'cups';

const SIGNS: readonly (readonly [worth: number, sign: string])[] = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']];
/** A whole number and a part of it. The larger it is, the less the small parts matter. */
export function parted(n: number): { n: number; text: string } {
  const signs = n >= 10 ? [SIGNS[0]!, SIGNS[7]!] : n >= 4 ? [SIGNS[0]!, SIGNS[4]!, SIGNS[7]!] : n >= 1 ? SIGNS.filter(([, s]) => s !== '⅛') : SIGNS;
  const whole = Math.floor(n + 1e-9);
  const [part, sign] = signs.reduce((a, b) => (Math.abs(b[0] - (n - whole)) < Math.abs(a[0] - (n - whole)) ? b : a));
  const all = whole + part;
  if (part === 1 || part === 0) return { n: Math.max(all, 0), text: String(all) };
  return { n: all, text: `${whole || ''}${sign}` };
}

const step = (n: number): number => (n < 3 ? 0.5 : n < 50 ? 1 : n < 250 ? 5 : n < 1000 ? 10 : 50);
const rounded = (n: number, by: number) => Math.round(n / by) * by;
/** A quarter of a hundred is as easy to weigh as ten, so 325 stays 325. */
const fitting = (n: number) => (n > 250 && n < 1000 && Math.abs(rounded(n, 25) - n) < n * 0.012 ? rounded(n, 25) : rounded(n, step(n)));
/** With a comma in Portuguese, and without noughts at the end. */
const decimal = (n: number, tongue: Tongue): string => {
  const text = String(Number(n.toFixed(2)));
  return tongue === 'pt' ? text.replace('.', ',') : text;
};

/** One amount: how much of which unit, and how that is written. */
export interface Figure {
  n: number;
  unit: Unit | null;
  text: string;
}
const withUnit = (text: string, n: number, unit: Unit, tongue: Tongue): string => `${text}\u00a0${unit[tongue][n > 1 ? 1 : 0]}`;

/** Grams or millilitres, in the size that suits them. */
function metric(n: number, kind: 'weight' | 'volume', tongue: Tongue): Figure {
  const by = Math.max(fitting(n), 0.5);
  const unit = unitOf(by >= 1000 ? (kind === 'weight' ? 'kg' : 'l') : kind === 'weight' ? 'g' : 'ml');
  const many = by / unit.size;
  return { n: many, unit, text: withUnit(decimal(many, tongue), many, unit, tongue) };
}
/** Spoons: three small ones are a large one. Below an eighth of a small one it is a pinch. */
function spoons(ml: number, tongue: Tongue, dessert = false): Figure {
  if (ml < 0.5) return { n: 1, unit: unitOf('pinch'), text: withUnit('1', 1, unitOf('pinch'), tongue) };
  const unit = unitOf(dessert ? 'dsp' : ml >= 14.5 || Math.abs(ml - 7.5) < 0.1 ? 'tbsp' : 'tsp');
  const { n, text } = parted(ml / unit.size);
  return { n, unit, text: withUnit(text, n, unit, tongue) };
}
function cups(ml: number, tongue: Tongue): Figure {
  if (ml < 58) return spoons(ml, tongue);
  const unit = unitOf('cup');
  const { n, text } = parted(ml / unit.size);
  return { n, unit, text: withUnit(text, n, unit, tongue) };
}
function ounces(g: number, tongue: Tongue): Figure {
  const unit = unitOf(g >= 453 ? 'lb' : 'oz');
  const { n, text } = parted(g / unit.size);
  // Nobody has scales for less than an eighth of an ounce.
  return n ? { n, unit, text: withUnit(text, n, unit, tongue) } : metric(g, 'weight', tongue);
}

const SPOONS = ['tsp', 'dsp', 'tbsp'];
/** What people have in front of them as a whole, and never as a part. Eggs are in `EGGS`. */
const WHOLE = new Set(['bay leaf', 'cinnamon stick', 'vanilla pod', 'piri-piri', 'chilli', 'clams']);
const EGGS = new Set(['egg', 'egg yolk', 'egg white']);

/** Any amount of anything, in the unit it comes in. `about` is true when it has gone from a cup to the scales, or back. */
export function figure(n: number, unit: Unit | null, tongue: Tongue, way: Way = 'as', id = ''): Figure & { about?: boolean } {
  if (!unit) {
    const { n: some, text } = EGGS.has(id) || WHOLE.has(id) ? { n: Math.max(1, Math.round(n)), text: String(Math.max(1, Math.round(n))) } : parted(Math.max(n, 1 / 8));
    return { n: some, unit, text };
  }
  if (unit.kind === 'own') {
    const { n: some, text } = unit.whole ? { n: Math.max(1, Math.round(n)), text: String(Math.max(1, Math.round(n))) } : parted(Math.max(n, 1 / 8));
    return { n: some, unit, text: withUnit(text, some, unit, tongue) };
  }
  const size = n * unit.size;
  const thick = dense(id);
  if (SPOONS.includes(unit.id)) {
    // Everybody has the same spoons. Only what has become a lot of them goes onto the scales, or into a cup.
    if (way === 'cups' && size >= 58) return cups(size, tongue);
    if (way === 'metric' && size >= 90) return thick ? { ...metric(size * thick, 'weight', tongue), about: true } : metric(size, 'volume', tongue);
    return spoons(size, tongue, unit.id === 'dsp');
  }
  if (way === 'metric') {
    if (unit.kind === 'volume' && unit.id === 'cup' && thick && !LIQUID.has(id)) return { ...metric(size * thick, 'weight', tongue), about: true };
    return metric(size, unit.kind, tongue);
  }
  if (way === 'cups') {
    if (unit.kind === 'volume') return cups(size, tongue);
    if (thick && size / thick >= 58 && id !== 'butter') return { ...cups(size / thick, tongue), about: true };
    return ounces(size, tongue);
  }
  if (unit.id === 'cup') return cups(size, tongue);
  if (unit.id === 'oz' || unit.id === 'lb') return ounces(size, tongue);
  if (unit.id === 'floz') {
    const { n: some, text } = parted(n);
    return { n: some, unit, text: withUnit(text, some, unit, tongue) };
  }
  // Whoever writes in decilitres wants them back, as long as they are any use.
  if ((unit.id === 'dl' || unit.id === 'cl') && size < 1000) {
    const some = rounded(n, unit.id === 'dl' ? 0.25 : 1) || n;
    return { n: some, unit, text: withUnit(decimal(some, tongue), some, unit, tongue) };
  }
  return metric(size, unit.kind, tongue);
}
/** Nobody weighs these, even if they could. */
const LIQUID = new Set(['milk', 'cream', 'olive oil']);

/** Portuguese words that change along with what they are about: `2 cebolas grandes`. */
const ALONG = /^(grande|m[ée]di[ao]|pequen[ao]|inteir[ao]|madur[ao]|fresc[ao]|picad[ao]|batid[ao]|ralad[ao]|descascad[ao])s?$/i;
/** The same thing for one of them, or for more than one. Only if I know how that is called. */
export function counted(what: string, many: boolean): string {
  const it = core(what);
  const name = named(it);
  if (!name?.good.some || name.one === name.many) return what;
  const at = what.indexOf(it);
  if (at < 0) return what;
  const fit = many ? name.many : name.one;
  const rest = what.slice(at + it.length);
  return what.slice(0, at) + fit + (name.tongue === 'pt' ? rest.replace(/^(?: [^\s,(]+)+/, (words) => words.split(' ').map((w) => (ALONG.test(w) ? w.replace(/s$/, '') + (many ? 's' : '') : w)).join(' ')) : rest);
}

export interface Said {
  /** The amount on its own, and everything after it. */
  much: string;
  what: string;
  /** All of it, in one go. */
  text: string;
  /** Something that whoever cooks should know about it. */
  note: string;
}

const LEFT: Record<Tongue, (exact: string, one: boolean) => string> = {
  en: (exact, one) => (one ? `${exact} by the sums: beat it, and leave the rest.` : `${exact} by the sums: beat the last one, and only use part of it.`),
  pt: (exact, one) => (one ? `${exact} by the sums: beat it, and leave the rest.` : `${exact} by the sums: beat the last one, and only use part of it.`),
};

/** A line of a recipe for `times` as many people. */
export function say(line: Line, times = 1, way: Way = 'as'): Said {
  const { raw, before, from, to, unit, joint, what, tongue, turned } = line;
  const plain = { much: '', what: raw, text: raw, note: '' };
  if (from === null) return plain;
  const id = idOf(what);
  const a = figure(from * times, unit, tongue, way, id);
  // Nothing has changed, so it stays the way somebody has written it.
  if (times === 1 && (way === 'as' || (a.unit === unit && !a.about) || (unit?.kind ?? 'own') === 'own')) {
    const at = turned || before ? -1 : raw.lastIndexOf(what);
    return at > 0 && what ? { much: raw.slice(0, at).trim(), what, text: raw, note: '' } : plain;
  }
  let much = a.text;
  let n = a.n;
  if (to !== null) {
    const b = figure(to * times, unit, tongue, way, id);
    n = b.n;
    if (b.text !== a.text) much = a.unit === b.unit && a.unit ? `${a.text.split('\u00a0')[0]}–${b.text}` : a.unit ? `${a.text} – ${b.text}` : `${a.text}–${b.text}`;
  }
  if (a.about) much = `${tongue === 'pt' ? 'cerca de' : 'about'} ${much}`;
  const tie = joint && a.unit && a.unit.kind === (unit?.kind ?? 'own') ? joint : joint && tongue === 'pt' ? joint : joint === 'of' ? 'of' : '';
  const rest = unit ? what : counted(what, n > 1);
  const exact = from * times;
  const note = EGGS.has(id) && !unit && Math.round(exact) > exact + 0.05 ? LEFT[tongue](parted(exact).text, Math.round(exact) <= 1) : EGGS.has(id) && !unit && exact < 0.95 ? LEFT[tongue](parted(exact).text, true) : '';
  const front = `${before}${much}`;
  const after = `${tie ? `${tie}${/['’]$/.test(tie) ? '' : ' '}` : ''}${rest}`;
  return { much: front, what: after, text: turned ? `${rest}: ${much}` : `${front} ${after}`.trim(), note };
}

/** What somebody reads when there is nothing to say about an amount. */
export const loose = (text: string): boolean => freely(text) || read(text).from === null;
