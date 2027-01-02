/**
 * Reads a line of a recipe the way a cook does: how much, of what size, and of what. Whatever it can't make out stays
 * where it is. `raw` always has the line as somebody has written it, so nothing ever gets lost.
 */
import { bare, named, NUMBERS, type Tongue, type Unit, UNITS } from './words';

export interface Line {
  raw: string;
  /** What stands before the amount, like `juice of`. */
  before: string;
  /** How much of it. Null means that nobody says: `salt to taste`. */
  from: number | null;
  /** If it is somewhere in between, this is the larger end of it. */
  to: number | null;
  unit: Unit | null;
  /** What ties the amount to the rest: `of`, `de`, or nothing. */
  joint: string;
  what: string;
  tongue: Tongue;
  /** The amount came last: `Flour: 200 g`. */
  turned: boolean;
}

const PARTS: Record<string, number> = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5, '⅘': 4 / 5, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
const PART = `[${Object.keys(PARTS).join('')}]`;
const BY = '\\s*[/⁄]\\s*';
const AND = '(?:\\s*(?:e|and|&|\\+)\\s*|\\s+|-)';
const WORDS = Object.keys(NUMBERS).sort((a, b) => b.length - a.length).join('|');
/** A number on its own: 2, 2.5, 2,5, 1/2, ½, 1 ½, 1 1/2, 1 e 1/2, or a word. */
const NUMBER = `(?:\\d+${AND}\\d+${BY}\\d+|\\d+${BY}\\d+|\\d+${AND}?${PART}|${PART}|\\d{1,3}(?:[., \\u00a0\\u202f]\\d{3})+(?![\\d.,])|\\d+(?:[.,]\\d+)?|(?:${WORDS})(?![\\p{L}\\d]))`;
const UNIT_WORDS = UNITS.flatMap((u) => [...u.en, ...u.pt, ...u.also]).sort((a, b) => b.length - a.length);
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const UNIT = `(?:${[...new Set(UNIT_WORDS)].map(escaped).join('|')})(?![\\p{L}])\\.?`;
const FLAGS = 'iu';

const unitBy = new Map<string, { unit: Unit; tongue: Tongue | null }>();
for (const unit of UNITS) {
  for (const word of unit.also) unitBy.set(bare(word), { unit, tongue: /[çãõáéíóúêâ]|^c\. |colher|^(ramo|saqueta|embalage|punhado|rodela|posta|lata|quilo|grama|litro|pe)s?/i.test(word) ? 'pt' : null });
  for (const tongue of ['pt', 'en'] as const) for (const word of unit[tongue]) unitBy.set(bare(word), { unit, tongue: unit.en[0] === unit.pt[0] ? null : tongue });
}
const unitFor = (text: string) => unitBy.get(bare(text.replace(/\s+/g, ' ').trim())) ?? unitBy.get(bare(text.replace(/\s+/g, ' ').replace(/\.$/, '').trim()));

/** What a number is worth. `small` is a unit nobody uses in thousandths, so a dot and three digits are a thousand of it. */
function worth(text: string, small: boolean): number {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (t in NUMBERS) return NUMBERS[t]!;
  const last = PARTS[t.at(-1)!];
  if (last !== undefined) return (parseFloat(t) || 0) + last;
  const split = /^(?:(\d+)\D+?)?(\d+) ?[/⁄] ?(\d+)$/u.exec(t);
  if (split) return Number(split[1] ?? 0) + Number(split[2]) / (Number(split[3]) || 1);
  const thousands = /^[1-9]\d{0,2}(?:[., \u00a0\u202f]\d{3})+$/u.test(t);
  if (thousands && (small || /[ \u00a0\u202f]/.test(t))) return Number(t.replace(/\D/g, ''));
  return Number(t.replace(',', '.'));
}

const FRONT = new RegExp(`^(${NUMBER})(?:\\s*(${UNIT}))?(?:\\s*(?:-|–|—|to|a|até|or|ou)\\s*(${NUMBER}))?(?:\\s*(${UNIT}))?`, FLAGS);
const BACK = new RegExp(`^(.*?[\\p{L})])\\s*[:,–—-]?\\s+(${NUMBER})(?:\\s*(?:-|–|—|to|a|até)\\s*(${NUMBER}))?\\s*(${UNIT})?\\s*$`, FLAGS);
/** The same amount once more in other units: `400 g (14 oz)`, `400 g / 14 oz`. */
const AGAIN = new RegExp(`^\\s*(?:/|\\()\\s*(?:about\\s+|cerca de\\s+|approx\\.?\\s+)?${NUMBER}\\s*(?:(?:-|–|to|a)\\s*${NUMBER}\\s*)?${UNIT}\\s*(?:\\)|(?=\\s))`, FLAGS);
const BEFORE = /^((?:(?:about|around|approx\.?|approximately|roughly|cerca de|aprox\.?|mais ou menos|up to|até)\s+)|(?:(?:the\s+)?(?:finely\s+grated\s+|grated\s+)?(?:juice|zest|peel|rind|sumo|raspa|casca|suco)(?:\s+(?:and|e)\s+(?:juice|zest|sumo|raspa))?\s+(?:of|from|de)\s+))/iu;
const OF = /^\s*(of|d['’]|de|do|da|dos|das)(?=\s|(?<=['’]))\s*/iu;
/** Nobody weighs these. */
const FREELY = /\b(?:to taste|as needed|q\.?\s?b\.?|quanto baste|a gosto)(?![\p{L}])/iu;
/** Words that only somebody writes whose recipe is in Portuguese. */
const PT = /(?:^|[\s(])(?:de|do|da|dos|das|com|sem|em|ao|à|para|ou|q\.?\s?b\.?|a gosto|picad[ao]s?|cortad[ao]s?|ralad[ao]s?|fresc[ao]s?|grandes?|m[ée]di[ao]s?|pequen[ao]s?|uma?|duas|dois)(?=[\s,).]|$)|[ãõç]/iu;

/** Which of the two languages this is in. */
export function tongueOf(text: string): Tongue {
  const it = named(text.trim());
  return it ? it.tongue : PT.test(text) ? 'pt' : 'en';
}

const plainly = (raw: string, tongue: Tongue): Line => ({ raw, before: '', from: null, to: null, unit: null, joint: '', what: raw, tongue, turned: false });

export function read(text: string): Line {
  // Lists on a page begin with a dot or a dash. Nobody needs those any more.
  const raw = text.replace(/[\u00a0\u202f]/g, ' ').replace(/^\s*(?:[-–—•*·▢□☐]\s*)+(?=\S)/u, '').replace(/\s+/g, ' ').trim();
  const none = plainly(raw, tongueOf(raw));
  const before = BEFORE.exec(raw)?.[0] ?? '';
  const rest = raw.slice(before.length);
  const front = FRONT.exec(rest);
  if (front) {
    const [all, first, unitA, second, unitB] = front as unknown as [string, string, string?, string?, string?];
    // `a` is a number in `a clove`, but not in `a little salt`.
    const weak = /^(?:an?|uma?)$/i.test(first.trim());
    // Without a second number, `2 cups a` has nothing to do with a range.
    const unitText = unitB ?? unitA;
    const found = unitText ? unitFor(unitText) : undefined;
    const unit = found?.unit ?? null;
    let after = rest.slice(all.length);
    // `1 folha de louro` is a bay leaf, and not a leaf of something.
    if (unit?.kind === 'own' && !unitB && !second && named(`${unitA} ${after.trim()}`.split(/[,(]/)[0]!.trim())) return { raw, before, from: worth(first, true), to: null, unit: null, joint: '', what: `${unitA}${after}`, tongue: tongueOf(`${unitA}${after}`.split(',')[0]!), turned: false };
    if (/d[uú]zia|dozen/i.test(first)) after = after.replace(OF, '');
    const known = weak && !unit && !/^\s*(?:little|few|bit|lot|couple|good|pouco|pouca)\b/iu.test(after) && !!after.trim().split(' ').slice(0, 3).some((w, i, ws) => named(w.replace(/[,;]$/, '')) ?? named(ws.slice(0, i + 1).join(' ')));
    // `1 x`, `2%` and `1st` are no amounts that anybody could read a unit from, but `2 x 400 g tins` is two of them.
    const clean = after === '' || /d[uú]zia|dozen/i.test(first) || /^[\s,.)(/:x×"”'’-]/u.test(after) || !!unit;
    if (clean && (!weak || unit || known)) {
      const small = unit?.id === 'g' || unit?.id === 'ml' || !unit;
      const a = worth(first, small);
      const b = second ? worth(second, small) : null;
      if (Number.isFinite(a) && a > 0 && (b === null || b > a)) {
        if (unit && unit.kind !== 'own') after = after.replace(AGAIN, ' ');
        const of = unit ? (OF.exec(after)?.[0] ?? '') : '';
        const what = after.slice(of.length).trim().replace(/^[,:]\s*/, '');
        const tongue = found?.tongue ?? (of ? (/of/i.test(of) ? 'en' : 'pt') : tongueOf(what));
        // `3 garlic cloves` are three cloves of garlic.
        const garlic = !unit && /^(?:(large|small|fat|big)\s+)?garlic cloves?(?![\p{L}])/iu.exec(what);
        if (garlic) return { raw, before, from: a, to: b, unit: unitBy.get('clove')!.unit, joint: 'of', what: `garlic${what.slice(garlic[0].length)}`, tongue: 'en', turned: false };
        if (what || unit) return { raw, before, from: a, to: b, unit, joint: of.trim(), what, tongue, turned: false };
      }
    }
  }
  if (FREELY.test(raw)) return none;
  const back = BACK.exec(raw);
  if (back) {
    const [, what, first, second, unitText] = back as unknown as [string, string, string, string?, string?];
    const found = unitText ? unitFor(unitText) : undefined;
    // `Flour type 55` is no amount, so without a unit there has to be a colon or a dash.
    if (found || /[:–—]\s+\S+$/.test(raw)) {
      const unit = found?.unit ?? null;
      const small = unit?.id === 'g' || unit?.id === 'ml' || !unit;
      const a = worth(first, small);
      const b = second ? worth(second, small) : null;
      if (Number.isFinite(a) && a > 0 && (b === null || b > a)) return { raw, before: '', from: a, to: b, unit, joint: '', what: what.replace(/[\s:,–—-]+$/, ''), tongue: found?.tongue ?? tongueOf(what), turned: true };
    }
  }
  return none;
}

/** What is only there to be left alone: `salt to taste`. */
export const freely = (text: string): boolean => FREELY.test(text);
/** The same without those words, for whoever goes shopping. */
export const without = (text: string): string => text.replace(new RegExp(`[\\s,(]*${FREELY.source}\\)?`, 'iu'), '').trim();
