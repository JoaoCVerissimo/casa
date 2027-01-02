/**
 * Takes recipes in, and lets them out. The format is the one search engines read, schema.org/Recipe as JSON-LD, so nearly
 * every page with a recipe on it has one, and other programs know what to do with mine. Plain text works as well.
 *
 * Nobody here fetches an address for somebody: a page has to be saved first, or copied.
 */
import { named } from '../sums/words';
import { read } from '../sums/read';
import { waits } from '../sums/times';
import { type Recipe, tidy } from './recipe';

type Bag = Record<string, unknown>;
const isBag = (it: unknown): it is Bag => typeof it === 'object' && it !== null && !Array.isArray(it);
const many = (it: unknown): unknown[] => (Array.isArray(it) ? it : it === undefined || it === null ? [] : [it]);

/* Out ------------------------------------------------------------------------------------------ */

const isAddress = (text: string): boolean => /^https?:\/\/\S+$/.test(text);
const ld = (it: Recipe): Bag => ({
  '@type': 'Recipe',
  name: it.title,
  recipeYield: [String(it.serves), `${it.serves} ${it.makes}`],
  ...(it.minutes ? { totalTime: `PT${it.minutes}M` } : {}),
  recipeIngredient: it.lines,
  recipeInstructions: it.steps.map((text) => ({ '@type': 'HowToStep', text })),
  ...(it.note ? { description: it.note } : {}),
  ...(it.words.length ? { keywords: it.words.join(', ') } : {}),
  ...(it.source ? (isAddress(it.source) ? { url: it.source } : { author: { '@type': 'Person', name: it.source } }) : {}),
});
/** One recipe, or as many as there are. */
export const written = (all: readonly Recipe[]): string =>
  JSON.stringify(all.length === 1 ? { '@context': 'https://schema.org', ...ld(all[0]!) } : { '@context': 'https://schema.org', '@graph': all.map(ld) }, null, 2);

/** The way somebody would write it into a message. */
export const plainly = (it: Recipe): string =>
  [it.title, `For ${it.serves} ${it.makes}`, ...(it.minutes ? [`Time: ${it.minutes} minutes`] : []), '', 'Ingredients', ...it.lines, '', 'Method', ...it.steps.map((s, i) => `${i + 1}. ${s}`), ...(it.note ? ['', 'Note', it.note] : []), ...(it.source ? ['', `From: ${it.source}`] : [])].join('\n');

/* In ------------------------------------------------------------------------------------------- */

const SIGNS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', eacute: 'é', ccedil: 'ç', atilde: 'ã', otilde: 'õ', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú', ecirc: 'ê', acirc: 'â', ocirc: 'ô', agrave: 'à' };
const sign = (all: string, name: string): string => {
  if (name[0] !== '#') return SIGNS[name.toLowerCase()] ?? all;
  const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : all;
};
/** Text without anything that only a browser would want to see. Some pages write their signs down twice. */
const words = (it: unknown): string => {
  let text = typeof it === 'string' || typeof it === 'number' ? String(it) : '';
  for (let i = 0; i < 2; i++) text = text.replace(/&(#x?[\da-f]+|\w+);/gi, sign);
  return text.replace(/<br\s*\/?>|<\/(?:p|li|div)>/gi, '\n').replace(/<[^>]*>/g, '').replace(/[ \t\u00a0]+/g, ' ').trim();
};
const lines = (it: unknown): string[] => words(it).split(/\n+/).map((l) => l.trim()).filter(Boolean);

/** `PT1H30M`, `P0DT45M`. */
const minutes = (it: unknown): number => {
  const found = /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:[\d.]+S)?)?$/i.exec(words(it));
  return found ? Number(found[1] ?? 0) * 1440 + Number(found[2] ?? 0) * 60 + Number(found[3] ?? 0) : 0;
};

/** Steps are words, or things with words in them, or parts of a recipe with such things in them. */
function steps(it: unknown): string[] {
  if (!isBag(it)) return Array.isArray(it) ? it.flatMap(steps) : lines(it).map(unnumbered);
  const inner = many(it.itemListElement);
  if (inner.length) {
    const name = words(it.name);
    const all = inner.flatMap(steps);
    return name && /section/i.test(String(it['@type'])) && all.length ? [`${name}: ${all[0]!}`, ...all.slice(1)] : all;
  }
  return it.item ? steps(it.item) : lines(it.text ?? it.description ?? it.name);
}
const unnumbered = (text: string): string => text.replace(/^(?:step\s*|passo\s*)?\d{1,2}\s*(?:[.):]|[-–](?=\s))\s*(?=\S)/i, '');

/** For how many, out of `4`, `4 servings`, `["6", "6 porções"]` or `Serves 4-6`. */
function serves(it: unknown): { serves?: number; makes?: string } {
  const all = many(it).map(words).filter((t) => /\d/.test(t)).sort((a, b) => b.length - a.length);
  const found = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to|a)\s*\d+)?\s*([^\d(]*)/u.exec(all[0] ?? '');
  if (!found) return {};
  const makes = found[2]!.trim().replace(/[.,;]+$/, '').toLowerCase();
  return { serves: Number(found[1]!.replace(',', '.')), makes: !makes || /^(servings?|serves?|persons?|people|por[çc][õo]es|por[çc][ãa]o|pessoas?|doses?|pax)\b/.test(makes) ? 'people' : makes };
}

const isRecipe = (it: Bag): boolean => many(it['@type']).some((t) => /(?:^|\/)Recipe$/.test(String(t)));
/** Looks for recipes wherever a page may have put them. */
function within(it: unknown, deep = 0): Bag[] {
  if (deep > 8) return [];
  if (Array.isArray(it)) return it.flatMap((one) => within(one, deep + 1));
  if (!isBag(it)) return [];
  return isRecipe(it) ? [it] : ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item', 'hasPart'].flatMap((name) => within(it[name], deep + 1));
}

function fromLd(it: Bag): Recipe {
  const author = many(it.author).map((a) => words(isBag(a) ? a.name : a)).filter(Boolean).join(', ');
  const url = [it.url, isBag(it.mainEntityOfPage) ? it.mainEntityOfPage['@id'] : it.mainEntityOfPage, it['@id']].map(words).find(isAddress);
  return tidy({
    title: words(it.name ?? it.headline),
    ...serves(it.recipeYield ?? it.yield),
    minutes: minutes(it.totalTime) || minutes(it.prepTime) + minutes(it.cookTime),
    lines: many(it.recipeIngredient ?? it.ingredients).flatMap(lines),
    steps: steps(it.recipeInstructions),
    note: words(it.description),
    source: url ?? author,
    words: many(it.keywords).flatMap((k) => words(isBag(k) ? k.name : k).split(',')).map((k) => k.trim()).filter(Boolean).slice(0, 8),
  });
}

/** Some pages have real line breaks inside of their words, which is not allowed, and every browser forgives them. */
const parsed = (text: string): unknown => {
  for (const it of [text, text.replace(/[\u0000-\u001f]+/g, ' ')])
    try {
      return JSON.parse(it);
    } catch {
      // The next one may work.
    }
  return undefined;
};

const PARTS = {
  lines: /^(?:ingredients?|ingredientes|what you need|you(?:'|’)ll need)\b.{0,30}$/iu,
  steps: /^(?:method|steps|directions?|instructions?|preparation|how to (?:make|do) it|modo de (?:preparo|fazer|prepara[çc][ãa]o)|prepara[çc][ãa]o|preparo|confe[cç][çc]?[ãa]o|passos)\b.{0,20}$/iu,
  note: /^(?:notes?|tips?|notas?|dicas?)\s*:?$/iu,
};
const FOR = /^(?:serves|makes|for|yields?|servings?|para|serve|rende|doses|por[çc][õo]es)\s*:?\s*(?:about\s+|cerca de\s+)?\d/iu;
const TIME = /^(?:(?:total |cooking |prep(?:aration)? )?time|takes|ready in|tempo(?: total)?|demora)\b/iu;
const FROM = /^(?:from|source|fonte|de|by|por)\s*:\s*(\S.*)$/iu;
const isLine = (text: string): boolean => text.length < 90 && !/[.!]$/.test(text) && (read(text).from !== null || !!named(text));

/** A recipe out of plain text, the way somebody gets it in a message. What nobody can place ends up in the steps, and is not lost. */
export function fromText(text: string): Recipe {
  const all = text.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim());
  const it = { title: '', lines: [] as string[], steps: [] as string[], note: [] as string[], source: '', minutes: 0, serves: undefined as number | undefined, makes: undefined as string | undefined };
  const headed = all.some((l) => PARTS.lines.test(l)) || all.some((l) => PARTS.steps.test(l));
  let part: 'top' | 'lines' | 'steps' | 'note' = 'top';
  for (const line of all) {
    if (!line) continue;
    const head = (['lines', 'steps', 'note'] as const).find((name) => PARTS[name].test(line));
    const from = FROM.exec(line);
    if (head) {
      part = head;
      const some = serves(/\d/.test(line) ? line : []);
      if (some.serves) Object.assign(it, { serves: some.serves });
    } else if (!it.title && part === 'top' && (headed || read(line).from === null)) it.title = line.replace(/^#+\s*/, '');
    else if (part !== 'lines' && it.serves === undefined && FOR.test(line) && line.length < 50) Object.assign(it, serves(line.replace(FOR, (m) => /\d$/.exec(m)![0])));
    else if (part !== 'steps' && !it.minutes && TIME.test(line) && waits(line)[0]) it.minutes = waits(line).reduce((sum, w) => sum + w.from, 0) / 60;
    else if (from) it.source = from[1]!;
    else if (part === 'lines') it.lines.push(read(line).raw);
    else if (part === 'steps') it.steps.push(unnumbered(line));
    else if (part === 'note') it.note.push(line);
    // Nobody has said where anything begins, so what looks like an amount is an ingredient, until the first step.
    else if (!headed && !it.steps.length && isLine(line)) it.lines.push(read(line).raw);
    else if (headed) it.note.push(line);
    else it.steps.push(unnumbered(line));
  }
  return tidy({ ...it, note: it.note.join('\n') });
}

const SCRIPT = /<script\b[^>]*\btype\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi;

/** All recipes in a file, or in whatever somebody has pasted: a page, JSON, or plain text. An empty list means that there are none. */
export function found(text: string): Recipe[] {
  const it = text.replace(/^\ufeff/, '').trim();
  if (!it) return [];
  if (/^[[{]/.test(it)) {
    const json = parsed(it);
    if (json !== undefined) return within(json).map(fromLd);
  }
  const scripts = [...it.matchAll(SCRIPT)].flatMap(([, json]) => within(parsed(json!.replace(/^\s*<!--|-->\s*$/g, ''))));
  if (scripts.length) return scripts.map(fromLd);
  // A page without one. Guessing what is the recipe and what is an advertisement would only make a mess.
  if (/<(?:html|body|script|div|head)\b/i.test(it)) return [];
  const one = fromText(it);
  return one.lines.length || one.steps.length ? [one] : [];
}
