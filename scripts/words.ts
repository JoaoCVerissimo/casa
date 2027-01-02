import { createReadStream, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip, gzipSync } from 'node:zlib';
import { guesses, plain, type Tongue } from '../src/reading/words/bases.ts';
import type { Entry, Sense } from '../src/reading/words/words.ts';

/**
 * Writes the two dictionaries of the reading room, `src/reading/words/en` and `pt`. Nobody has to run this again, unless one
 * of these has become better. Get them, unpack the ones that are packed, and say where they are:
 *
 *   node scripts/words.ts en <folder> <text>
 *     Open English WordNet, the JSON one that calls itself “plus”, because only that one knows names: https://github.com/globalwordnet/english-wordnet/releases
 *     Webster’s Unabridged Dictionary of 1913, as a plain text: https://www.gutenberg.org/ebooks/29765
 *   node scripts/words.ts pt <file> <folder>
 *     Wikcionário, taken apart by Wiktextract: https://kaikki.org/dictionary/downloads/pt/pt-extract.jsonl.gz
 *     Dicionário Aberto, Cândido de Figueiredo’s of 1913, as XML: https://github.com/ambs/Dicionario-Aberto
 *
 * The first of each pair is the newer one, and the second one only says what the first does not know.
 */

/** So many meanings of a word fit on a slip, and none of them is longer than this. Whoever wants all of it wants a real dictionary. */
const [MOST, LONG] = [4, 260];
/** How many letters go into one file. Packed, that is about a third. */
const PIECE = 90_000;

type Words = Map<string, Sense[]>;
const put = (all: Words, word: string, ...some: Sense[]) => void (some.length && all.set(word, [...(all.get(word) ?? []), ...some]));
const neat = (text: string): string => text.replace(/\s+/g, ' ').replace(/\s+([,;.:)])/g, '$1').replace(/[;,:]$/, '').trim();
/** How many meanings there were, before only the first ones were left. */
const many = new WeakMap<Sense & object, number>();
/** No more than there is room for. What is too long stays out as a whole: half a meaning may say something else. */
function one(from: 0 | 1, kind: string, all: string[]): Sense[] {
  const clean = [...new Set(all.map(neat).filter((d) => d.length > 1))];
  const fits = clean.filter((d) => d.length <= LONG);
  // If there is only a long one, whole sentences of it are still better than nothing.
  const good = fits.length ? fits : clean.slice(0, 1).flatMap((d) => /^[\s\S]{60,520}(?=[.;] )/.exec(d)?.[0] ?? []);
  if (!good.length) return [];
  const it: Sense & object = [from, kind, ...good.slice(0, MOST)];
  many.set(it, good.length);
  return [it];
}
const json = <T>(at: string): T => JSON.parse(readFileSync(at, 'utf8')) as T;
/** One word, as somebody can tap on it. */
const ONE = /^['’]?\p{L}[\p{L}\p{M}'’.-]*$/u;

/* English ------------------------------------------------------------------------------------------ */

function wordnet(dir: string): Words {
  const all: Words = new Map();
  const means = new Map<string, string>();
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  for (const f of files.filter((f) => !f.startsWith('entries'))) for (const [id, { definition }] of Object.entries(json<Record<string, { definition?: string[] }>>(`${dir}/${f}`))) if (definition?.[0]) means.set(id, definition[0]);
  const KINDS: Record<string, string> = { n: 'noun', v: 'verb', a: 'adj', s: 'adj', r: 'adv' };
  for (const f of files.filter((f) => f.startsWith('entries'))) {
    for (const [word, kinds] of Object.entries(json<Record<string, Record<string, { form?: string[]; sense?: { synset: string }[] }>>>(`${dir}/${f}`))) {
      if (!ONE.test(word)) continue;
      for (const [k, { form, sense = [] }] of Object.entries(kinds)) {
        const kind = KINDS[k[0]!];
        if (kind) put(all, word, ...one(0, kind, sense.flatMap((s) => means.get(s.synset) ?? [])));
        // “Saw” leads to “see”. What follows a rule gets there without this.
        for (const it of form ?? []) if (ONE.test(it)) put(all, it, `${kind ?? 'any'}>${word}`);
      }
    }
  }
  return all;
}

/** The small words that hold a sentence together. WordNet has none of them, and thinks that “he” is a gas. */
const SMALL = /auxiliary|^(?:(?:poss|pers|rel|interrog|indef|def|compound|possessive|personal)\w*\.? ?)*(?:pron|prep|conj|article|art)\b/i;

function webster(at: string, known: Words): Words {
  const all: Words = new Map();
  const lines = readFileSync(at, 'utf8').split(/\r?\n/);
  const begins = lines.map((line, i) => (/^[A-Z][A-Z'’ -]*(?:; [A-Z'’ -]+)*$/.test(line) && !lines[i - 1] && /^[A-Z][^a-z]*[a-z]/.test(lines[i + 1] ?? '') ? i : -1)).filter((i) => i >= 0);
  for (const [n, at] of begins.entries()) {
    const words = lines[at]!.split('; ').map((w) => w.toLowerCase()).filter((w) => ONE.test(w));
    const body = lines.slice(at + 1, begins[n + 1] ?? lines.length);
    const empty = body.indexOf('');
    const head = body.slice(0, empty < 0 ? body.length : empty).join(' ');
    const said = /,\s*((?:[a-z]+\.?\s?(?:&\s)?){1,4})/.exec(head.replace(/\([^)]*\)/g, '').replace(/\[.*$/, ''))?.[1]?.trim() ?? '';
    const small = SMALL.test(said) || /auxiliary/.test(head) || /^(?:the|a|an)$/.test(words[0] ?? '');
    const kind = /auxiliary/.test(head) ? 'verb' : /pron/.test(said) ? 'pron' : /prep/.test(said) ? 'prep' : /conj/.test(said) ? 'conj' : /art/.test(said) || /^(?:the|a|an)$/.test(words[0] ?? '') ? 'art' : /^interj/.test(said) ? 'interj' : /^(?:v|imp|p\. ?p|3d)/.test(said) ? 'verb' : /^a(?:dj)?\b/.test(said) && !/^adv/.test(said) ? 'adj' : /^adv/.test(said) ? 'adv' : /^n/.test(said) ? 'noun' : '';
    // A meaning goes on in the next line only if there was no room left in this one. What comes after that is somebody who gets quoted.
    const meanings: string[] = [];
    for (let i = 0; i < body.length; i++) {
      if (/^Note: /.test(body[i]!) && meanings.length) break;
      const first = /^(?:Defn: |\d+\. |\([a-z]\) )+(.*)/.exec(body[i]!)?.[1];
      if (!first || /^\([A-Z][^)]*\)$/.test(first)) continue;
      let text = first;
      while (body[i + 1] && body[i]!.length + 1 + body[i + 1]!.split(' ')[0]!.length >= 70) text += ` ${body[++i]!}`;
      meanings.push(text);
    }
    // Nobody in here reads Chaucer, and “See Thee” is of no use to anybody who can only tap.
    const found = one(1, kind, meanings.filter((m) => /[a-z]/.test(m) && !/^(?:See|Same as) |\[Obs/.test(m)).map((m) => m.replace(/\s*-- .*$/, '').replace(/\s*Etym:.*$/, '').replace(/^\([A-Z][\w. ]*\)\s*/, '').replace(/- -/g, '–').replace(/[:;,]?\s*[-–]+$/, '').replace(/\s*It is used especially:?$/, '').replace(/--/g, '–')));
    if (!found.length || (small && /^v/.test(said) && !/auxiliary/.test(head))) continue;
    for (const word of words) {
      if (small) put(all, word, ...found);
      else if (!known.has(word) && !known.has(word[0]!.toUpperCase() + word.slice(1))) put(all, word, ...found);
    }
  }
  return all;
}

/* Portuguese --------------------------------------------------------------------------------------- */

const NAMES: Record<string, string> = { verb: 'verb', adj: 'adj', adv: 'adv', pron: 'pron', prep: 'prep', conj: 'conj', article: 'art', num: 'num', intj: 'interj', contraction: 'contr', abbrev: 'abbr', name: 'noun', particle: 'adv' };

async function wikcionario(at: string): Promise<Words> {
  interface Line { word: string; lang_code: string; pos: string; tags?: string[]; senses?: { glosses?: string[]; form_of?: { word: string }[] }[] }
  const all: Words = new Map();
  const forms: [string, string][] = [];
  for await (const line of createInterface({ input: createReadStream(at).pipe(createGunzip()) })) {
    const { word, lang_code, pos, tags = [], senses = [] } = JSON.parse(line) as Line;
    const kind = pos === 'noun' ? (tags.includes('feminine') === tags.includes('masculine') ? 'noun' : tags.includes('feminine') ? 'f' : 'm') : NAMES[pos];
    if (lang_code !== 'pt' || !kind || !ONE.test(word)) continue;
    const meanings: string[] = [];
    for (const { glosses = [], form_of } of senses) {
      const text = neat((glosses.at(-1) ?? '').replace(/⁽.*?⁾/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/[¹²³]/g, ''));
      // “Vide direção” only says that there is a newer way to write it.
      const form = (form_of || /^(?:primeira|segunda|terceira) pessoa/i.test(text)) && (/(?:do verbo|plural de|feminino de|diminutivo de|aumentativo de|superlativo de)\s+["“]?([\p{L}-]+)["”]?\.?$/iu.exec(text)?.[1] ?? form_of?.[0]?.word);
      const other = form || /^(?:vide|ver|veja|forma (?:antiga|arcaica|obsoleta) de|o mesmo que)\s+["“]?([\p{L}-]+)["”]?\.?$/iu.exec(text)?.[1];
      if (other) forms.push([word, `${form ? (pos === 'noun' ? 'noun' : pos === 'verb' ? 'verb' : 'any') : 'any'}>${other}`]);
      else if (/\p{L}{2}/u.test(text)) meanings.push(text);
    }
    put(all, word, ...one(0, kind, meanings));
  }
  for (const [form, to] of new Map(forms.map((it) => [it.join(' '), it])).values()) {
    const word = to.slice(to.indexOf('>') + 1);
    if (form !== word && ONE.test(word)) put(all, form, to);
  }
  return all;
}

function aberto(dir: string, known: Words): Words {
  const all: Words = new Map();
  const has = new Set([...known.keys()].map(plain));
  const text = (it: string) => it.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '’').replace(/&amp;/g, '&');
  const kindOf = (said: string) => (/^v\./i.test(said) ? 'verb' : /^adj/i.test(said) ? 'adj' : /adv/i.test(said) ? 'adv' : /prep/i.test(said) ? 'prep' : /conj/i.test(said) ? 'conj' : /pron/i.test(said) ? 'pron' : /^interj/i.test(said) ? 'interj' : /^m\. e f|^s\. m\. e f/i.test(said) ? 'noun' : /^(?:s\. )?m/i.test(said) ? 'm' : /^(?:s\. )?f/i.test(said) ? 'f' : '');
  for (const f of readdirSync(dir).filter((f) => /^[A-Z]\.xml$/.test(f))) {
    for (const [, entry] of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/<entry [^>]*>([\s\S]*?)<\/entry>/g)) {
      const word = text(/<orth>([\s\S]*?)<\/orth>/.exec(entry!)?.[1] ?? '').trim();
      // It writes every one of them with a capital.
      const low = word.toLowerCase();
      if (!ONE.test(low) || has.has(plain(low))) continue;
      let kind = '';
      for (const [, sense] of entry!.matchAll(/<sense[^>]*>([\s\S]*?)<\/sense>/g)) {
        kind = kindOf(text(/<gramGrp>([\s\S]*?)<\/gramGrp>/.exec(sense!)?.[1] ?? '').trim()) || kind;
        const lines = text(/<def>([\s\S]*?)<\/def>/.exec(sense!)?.[1] ?? '').split('\n').map((l) => l.trim());
        // Where a word comes from, and what one can say with it, are for a larger page than this.
        const found = one(1, kind, lines.filter((l) => l && !/^[(_]/.test(l)).map((l) => l.replace(/\s*Cf\..*$/, '').replace(/\s*\((?:De|Do|Da|Lat|Gr|Cp|Fr|It)\b[^)]*\)\.?$/, '').replace(/_/g, '')));
        put(all, low, ...found);
      }
    }
  }
  return all;
}

/* Both --------------------------------------------------------------------------------------------- */

/** What a word is most of the time comes first: that is where it has the most meanings. The small ones are never anything else. */
function sorted(senses: Sense[]): Entry {
  const weight = (s: Sense) => (typeof s === 'string' ? 999 : /^(?:pron|prep|conj|art|contr)$/.test(s[1]) ? 500 : many.get(s) ?? 0);
  return [...new Set(senses)].map((s, i) => [s, i] as const).sort((a, b) => weight(b[0]) - weight(a[0]) || a[1] - b[1]).map(([s]) => s).slice(0, 6);
}
/** Puts them in order, and cuts that into files. */
function write(tongue: Tongue, all: Words): void {
  const dir = new URL(`../src/reading/words/${tongue}/`, import.meta.url);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  /** Whether somebody who only knows the rules gets from one word to the other. Then nobody has to write that down. */
  const led = (from: string, to: string) => guesses(from, tongue).find((g) => all.get(g.word)?.some((s) => typeof s !== 'string' && (g.kind === 'any' || g.kind === s[1] || (g.kind === 'noun' && /^[mf]$/.test(s[1])))))?.word === to;
  for (const [word, senses] of all) {
    const rest = senses.filter((s) => typeof s !== 'string' || !led(word, s.slice(s.indexOf('>') + 1)));
    if (rest.length) all.set(word, rest);
    else all.delete(word);
  }
  const words = [...all].map(([word, senses]): readonly [string, string, Entry] => [plain(word), word, sorted(senses)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1));
  const first: string[] = [];
  let [piece, size, packed]: [Record<string, Entry>, number, number] = [{}, 0, 0];
  const close = () => {
    const text = JSON.stringify(piece);
    packed += gzipSync(text).length;
    writeFileSync(new URL(`words-${tongue}-${String(first.length - 1).padStart(3, '0')}.json`, dir), `${text}\n`);
    [piece, size] = [{}, 0];
  };
  let last = '';
  for (const [flat, word, entry] of words) {
    // Words that only differ in their accents stay together.
    if (size > PIECE && flat !== last) close();
    if (!size) first.push(flat);
    piece[word] = entry;
    size += word.length + JSON.stringify(entry).length + 4;
    last = flat;
  }
  close();
  writeFileSync(new URL('first.json', dir), `${JSON.stringify(first)}\n`);
  console.log(`${tongue}: ${words.length} words in ${first.length} files, ${(packed / 1e6).toFixed(1)} MB packed.`);
}

const [tongue, a, b] = process.argv.slice(2);
if (!a || !b) throw new Error('Say which language, and where the two dictionaries are. See the top of this file.');
if (tongue === 'en') {
  const newer = wordnet(a);
  const older = webster(b, newer);
  for (const [word, senses] of older) {
    const small = senses.some((s) => typeof s !== 'string' && /^(?:pron|prep|conj|art)$/.test(s[1]));
    // Nobody who taps on “He” wants to hear about helium.
    if (small) for (const name of [word.toUpperCase(), word[0]!.toUpperCase() + word.slice(1)]) newer.delete(name);
    newer.set(word, small ? [...senses, ...(newer.get(word) ?? [])] : [...(newer.get(word) ?? []), ...senses]);
  }
  write('en', newer);
} else if (tongue === 'pt') {
  const newer = await wikcionario(a);
  for (const [word, senses] of aberto(b, newer)) put(newer, word, ...senses);
  write('pt', newer);
}
