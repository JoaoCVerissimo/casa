/** Finds what there is to wait for in a step of a recipe, and what one needs for it. */
import { read, without } from './read';
import { bare, core, idOf, named, NUMBERS } from './words';

export interface Wait {
  /** Where it stands in the step. */
  at: number;
  end: number;
  /** In seconds. If it is somewhere in between, `to` is the later end of it. */
  from: number;
  to: number | null;
  /** What happens in the meantime: `Simmer`. */
  name: string;
}

const WORDS = Object.keys(NUMBERS).filter((w) => !/d[uú]zia|dozen/.test(w)).concat('quinze', 'vinte', 'trinta', 'quarenta', 'fifteen', 'twenty', 'thirty', 'forty').sort((a, b) => b.length - a.length);
const MORE: Record<string, number> = { quinze: 15, vinte: 20, trinta: 30, quarenta: 40, fifteen: 15, twenty: 20, thirty: 30, forty: 40 };
const N = `(?:\\d+\\s?[½¼¾]|[½¼¾]|\\d+(?:[.,]\\d+)?|(?:${WORDS.join('|')})(?![\\p{L}]))`;
const HOUR = 'hours?|hrs?|h|horas?';
const MINUTE = 'minutes?|mins?|minutos?|min';
const SECOND = 'seconds?|secs?|segundos?|seg';
const FIND = new RegExp(
  `(?<![\\p{L}\\d.,/])(${N})(?:\\s*(?:-|–|—|to|a|or|ou)\\s*(${N}))?[\\s-]*(?:(${HOUR})|(${MINUTE})|(${SECOND}))(?![\\p{L}])\\.?` +
  `(?:(?:\\s*(?:and|e|,)?\\s*)(?:(a half|half|meia)(?![\\p{L}])|(\\d{1,2})\\s*(?:${MINUTE})(?![\\p{L}])|(?<=h\\s?)(\\d{2})(?!\\d)))?`, 'giu');
/** These say how often or by when, and nobody waits for that next to the stove. */
const NOT = /(?:every|each|within|up to|at most|after|cada|no máximo|após|depois de|dentro de|ao fim de)\s+(?:about\s+|cerca de\s+)?$/iu;

/** What one does while the clock runs. The first is how it is called, and the rest is how it may be written. */
const DOING: readonly (readonly [string, RegExp])[] = (
  [
    ['Simmer', 'simmer\\w*|lume brando|apur\\w+'], ['Boil', 'boil\\w*|ferv\\w+'], ['Bake', 'bak(?:e|es|ing)|oven|forno'], ['Roast', 'roast\\w*|ass(?:ar|e|ando)'],
    ['Fry', 'fry\\w*|fries|fried|frit\\w+|refog\\w+|sauté\\w*|alour\\w+|soften\\w*'], ['Grill', 'grill\\w*|grelh\\w+'], ['Steam', 'steam\\w*|vapor'], ['Soak', 'soak\\w*|demolh\\w+|molho'],
    ['Rise', 'rise|rising|prov(?:e|ing)|leved\\w+'], ['Chill', 'chill\\w*|fridge|frigorífico|refriger\\w+'], ['Cool', 'cool\\w*|arrefe\\w+'], ['Steep', 'steep\\w*|infus\\w+'], ['Marinate', 'marinat\\w+|marinar'],
    ['Knead', 'knead\\w*|amass\\w+'], ['Rest', 'rest|rests|resting|stand|repous\\w+|descans\\w+'], ['Stir', 'stir\\w*|mex\\w+|whisk\\w*|beat\\w*|bat(?:er|a|endo)'], ['Cook', 'cook\\w*|coz\\w+|cov(?:er|ered)|tap\\w+'],
  ] as const
).map(([name, words]) => [name, new RegExp(`(?<![\\p{L}])(?:${words})(?![\\p{L}])`, 'giu')] as const);

const worth = (text: string): number => {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (t in MORE) return MORE[t]!;
  return NUMBERS[t] ?? read(`${t} x`).from ?? Number(t.replace(',', '.'));
};

/** The verb closest before the time. If there is none, the first one after it: `For 20 minutes, let it simmer`. */
function doing(step: string, at: number): string {
  let best: { name: string; far: number } | null = null;
  for (const [name, words] of DOING)
    for (const { index } of step.matchAll(words)) {
      const far = index < at ? at - index : 1000 + index - at;
      if (!best || far < best.far) best = { name, far };
    }
  return best?.name ?? 'Wait';
}

export function waits(step: string): Wait[] {
  const all: Wait[] = [];
  for (const it of step.matchAll(FIND)) {
    const [text, a, b, hour, minute, , half, more, bare2] = it as unknown as [string, string, ...(string | undefined)[]];
    if (NOT.test(step.slice(0, it.index))) continue;
    const size = hour ? 3600 : minute ? 60 : 1;
    const extra = half ? size / 2 : Number(more ?? bare2 ?? 0) * 60;
    // `2 minutes 30` does not exist, and `20 minutes and 5 minutes more` are two of them.
    const tail = hour || half ? extra : 0;
    const from = Math.round(worth(a) * size + tail);
    const to = b ? Math.round(worth(b) * size + tail) : null;
    if (!(from > 0) || from > 48 * 3600) continue;
    const trimmed = text.trimEnd().replace(/[.,]$/, '');
    all.push({ at: it.index, end: it.index + trimmed.length, from, to: to && to > from ? to : null, name: doing(step, it.index) });
  }
  return all;
}

const inside = (text: string, word: string): boolean => new RegExp(`(?<![\\p{L}])${bare(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'u').test(text);

/** Which of the lines a step talks about. */
export function needs(step: string, lines: readonly string[]): number[] {
  const text = bare(step);
  return lines.flatMap((raw, i) => {
    const line = read(raw);
    const what = without(line.what) || line.what;
    const it = core(what);
    if (!it || /:\s*$/.test(raw)) return [];
    const good = named(it)?.good;
    const last = bare(it).split(' ').at(-1)!;
    const names = good ? [...good.en, ...good.pt].flatMap((n) => n.split('/')) : [it];
    // `the clams` are the live clams, and `chouriço` is also a chouriço of a hundred grams.
    const close = last.length > 2 && !['powder', 'sauce', 'paste', 'stick', 'leaf', 'leaves'].includes(last) ? [last, last.replace(/s$/, ''), `${last}s`] : [];
    return [...names, ...close].some((n) => inside(text, n)) ? [i] : [];
  });
}

/** What somebody should know who makes more or less of it than the recipe says. `times` only changes amounts. */
export function advice({ lines, steps }: { lines: readonly string[]; steps: readonly string[] }, times: number): string[] {
  if (Math.abs(times - 1) < 0.15) return [];
  const all: string[] = [];
  const text = steps.join('\n');
  const tin = /(\d{2})[\s-]*cm(?=[^.]{0,40}\b(?:tin|pan|mould|ring|dish|form|forma|tarteira)\b)|\b(?:tin|pan|mould|dish|forma|tarteira)\b[^.]{0,30}?(\d{2})[\s-]*cm/iu.exec(text);
  const oven = /\b(?:oven|bake|roast|forno)/i.test(text);
  if (tin) {
    const wide = Number(tin[1] ?? tin[2]);
    const other = Math.round(wide * Math.sqrt(times));
    all.push(times > 1
      ? `The tin has to grow as well: about ${other} cm instead of ${wide}, or a second one. In a fuller tin it takes longer, so go by the test and not by the clock.`
      : `The tin has to shrink as well: about ${other} cm instead of ${wide}. Otherwise it gets flat, and is done much sooner.`);
  } else if (oven) all.push(times > 1 ? 'Several pieces next to each other take about as long as one, if there is some room between them. One larger piece takes longer.' : 'A smaller piece is done sooner. Look at it well before the time is up.');
  if (/\b(?:boil|simmer|ferv|coz)/i.test(text)) all.push(times > 1 ? 'A fuller pot takes longer to come to the boil. From then on the times stay the same.' : 'With less in the pot it gets thick sooner, and it may need a little more water.');
  if (times > 1 && /\b(?:fry|brown|soften|refog|alour)/i.test(text)) all.push('Fry in two goes if the pan gets crowded. Otherwise it stews.');
  const strong = lines.some((l) => ['salt', 'coarse salt', 'chilli', 'piri-piri', 'paprika', 'cayenne', 'pepper', 'black pepper'].includes(idOf(without(read(l).what))) && read(l).from !== null);
  if (times >= 2 && strong) all.push('Begin with less salt and spice than it says here, and taste.');
  return all;
}
