/**
 * From a word the way it stands in a sentence to the ones it may come from: “stories” to “story”, “fizeram” to “fazer”.
 * These are only guesses, and quick ones. Whoever asks looks each of them up, and what is in no dictionary was none.
 * Forms that follow no rule are in the dictionary itself, see `scripts/words.ts`.
 */

/** What kind of word a guess would have to be. `any` is for those that can be anything. */
export type Kind = 'noun' | 'verb' | 'adj' | 'any';
export interface Guess {
  word: string;
  kind: Kind;
}
export type Tongue = 'en' | 'pt';

/** The ones there is a dictionary for. */
export const tongueOf = (lang: string): Tongue | null => (/^en\b/i.test(lang) ? 'en' : /^pt\b/i.test(lang) ? 'pt' : null);

/** Without capitals, accents and curls. Dictionaries of 1913 put their accents somewhere else, and this finds them anyway. */
export const plain = (word: string): string => word.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘ʼ]/g, "'");

const all = (kind: Kind, ...words: (string | false)[]): Guess[] => words.flatMap((word) => (word && word.length > 1 ? [{ word, kind }] : []));

/* English ------------------------------------------------------------------------------------------ */

/** What is left of a word when two have grown together. */
const SHORT: Record<string, string[]> = { "won't": ['will', 'not'], "can't": ['can', 'not'], "shan't": ['shall', 'not'], "ain't": ['be', 'not'], "'tis": ['it', 'be'], "'twas": ['it', 'be'], "let's": ['let'], hast: ['have'], hadst: ['have'], mayest: ['may'], mayst: ['may'], mightest: ['might'], hath: ['have'], doth: ['do'], dost: ['do'], shalt: ['shall'], wert: ['be'], wast: ['be'] };
const TAILS: Record<string, string[]> = { "n't": ['not'], "'ll": ['will'], "'ve": ['have'], "'re": ['be'], "'m": ['be'], "'d": ['would', 'have'] };

/** What it is made of, if it is more than one word: “don’t”. */
export function together(word: string, tongue: Tongue): string[] {
  if (tongue !== 'en') return [];
  const it = word.replace(/[’‘ʼ]/g, "'");
  const tail = Object.keys(TAILS).find((t) => it.endsWith(t));
  return (Object.hasOwn(SHORT, it) && SHORT[it]) || (tail ? [it.slice(0, -tail.length), ...TAILS[tail]!] : []);
}

/** “stopp” comes from “stop”. */
const single = (stem: string): string | false => /([b-df-hj-np-tv-z])\1$/.test(stem) && stem.slice(0, -1);
/** Whatever it ends in once an ending is gone: “hop” from “hopped”, “hope” from “hoped”. */
const stems = (word: string, end: string): (string | false)[] => {
  const stem = word.slice(0, -end.length);
  if (!/[aeiouy]/.test(stem)) return [];
  // “Hop” would have two of them, so “hoped” is not about hopping. And “call” had two before.
  const lone = /(?:^|[^aeiou])[aeiouy][^aeiouywx]$/.test(stem);
  return /(?:ll|ss|ff|zz)$/.test(stem) ? [stem, single(stem)] : lone ? [`${stem}e`, stem] : [single(stem), stem, `${stem}e`];
};

function english(word: string): Guess[] {
  const bare = word.replace(/'s?$/, '');
  const out: Guess[] = bare !== word ? [{ word: bare, kind: 'any' }, ...english(bare)] : [];
  const ends = (...some: string[]) => some.some((e) => word.endsWith(e));
  if (ends('ies')) out.push(...all('any', `${word.slice(0, -3)}y`, word.slice(0, -1)));
  else if (ends('ves')) out.push(...all('any', word.slice(0, -1), `${word.slice(0, -3)}f`, `${word.slice(0, -3)}fe`));
  else if (ends('es')) out.push(...all('any', word.slice(0, -1), word.slice(0, -2)));
  else if (ends('s') && !ends('ss', 'us', 'is')) out.push(...all('any', word.slice(0, -1)));
  if (ends('men')) out.push(...all('noun', `${word.slice(0, -3)}man`));
  if (ends('ied')) out.push(...all('verb', `${word.slice(0, -3)}y`, word.slice(0, -1)));
  else if (ends('ed')) out.push(...all('verb', ...stems(word, 'ed')));
  if (ends('ying')) out.push(...all('verb', `${word.slice(0, -4)}ie`));
  if (ends('ing')) out.push(...all('verb', ...stems(word, 'ing')));
  // “Nothin'”, and how people spoke to each other in the Bible.
  if (ends("in'")) out.push(...all('any', `${word.slice(0, -1)}g`), ...english(`${word.slice(0, -1)}g`));
  if (ends('eth')) out.push(...all('verb', ...stems(word, 'eth')));
  if (ends('ier')) out.push(...all('adj', `${word.slice(0, -3)}y`));
  else if (ends('er')) out.push(...all('adj', ...stems(word, 'er')));
  if (ends('iest')) out.push(...all('adj', `${word.slice(0, -4)}y`));
  else if (ends('est')) out.push(...all('adj', ...stems(word, 'est')), ...all('verb', ...stems(word, 'est')));
  // “Seest” and “wouldst”.
  if (ends('st')) out.push(...all('verb', word.slice(0, -2)));
  if (ends('ily')) out.push(...all('adj', `${word.slice(0, -3)}y`));
  else if (ends('ly')) out.push(...all('adj', word.slice(0, -2), `${word.slice(0, -2)}le`));
  return out;
}

/** The same word as they write it on the other side of the ocean, for when nobody knows it over here. */
export function overseas(word: string): string[] {
  const out = [word.replace(/is(e[ds]?|ing|ations?)$/, 'iz$1'), word.replace(/(..[^aeiou])our(s|ed|ing|able|ably|ful|less|ites?)?$/, '$1or$2'), word.replace(/yse([ds]?)$/, 'yze$1'), word.replace(/([tb])re(s?)$/, '$1er$2'), word.replace(/ll(ed|ing|er|ers)$/, 'l$1'), word.replace(/æ/g, 'ae').replace(/œ/g, 'oe'), word.replace(/[æœ]/g, 'e')];
  return out.filter((it) => it !== word);
}

/* Portuguese --------------------------------------------------------------------------------------- */

/** How verbs end, behind what never changes. */
const ENDS: Record<'ar' | 'er' | 'ir', string> = {
  ar: 'o as a amos ais am ava avas ávamos áveis avam ei aste ou ámos astes aram ara aras áramos áreis arei arás ará aremos areis arão aria arias aríamos aríeis ariam e es emos eis em asse asses ássemos ásseis assem ar ares armos ardes arem ai ando ado ada ados adas',
  er: 'o es e emos eis em ia ias íamos íeis iam i este eu estes eram era eras êramos êreis erei erás erá eremos ereis erão eria erias eríamos eríeis eriam a as amos ais am esse esses êssemos êsseis essem er eres ermos erdes erem ei endo ido ida idos idas',
  ir: 'o es e imos is em ia ias íamos íeis iam i iste iu istes iram ira iras íramos íreis irei irás irá iremos ireis irão iria irias iríamos iríeis iriam a as amos ais am isse isses íssemos ísseis issem ir ires irmos irdes irem indo ido ida idos idas ís í íram íra íste ísse íssem ído ída ídos ídas',
};
const ENDINGS = Object.entries(ENDS).flatMap(([verb, some]) => some.split(' ').map((end) => [end, verb] as const)).sort((a, b) => b[0].length - a[0].length);
/** Before some vowels, a sound gets written in another way, or turns into another one: “fiquei” comes from “ficar”, and “sinto” from “sentir”. */
const respelt = (stem: string, end: string, verb: string): string[] => {
  if (verb === 'ar') return /^[eé]/.test(end) ? [/qu$/.test(stem) ? stem.replace(/qu$/, 'c') : /gu$/.test(stem) ? stem.slice(0, -1) : stem.replace(/c$/, 'ç')] : [];
  if (!/^[aoâá]/.test(end)) return [];
  const it = stem.replace(/ç$/, 'c').replace(/j$/, 'g');
  return [it, ...(verb === 'ir' ? [it.replace(/i([^aeiou]+)$/, 'e$1'), it.replace(/u([^aeiou]+)$/, 'o$1'), `${it.replace(/i([^aeiou]+)$/, 'e$1')}u`] : [`${it}u`])];
};
/** Verbs that go their own way, and all the longer ones that are made of them: “pôs” and “supôs”, “fez” and “desfez”. */
const PAST = '(?:e|este|emos|estes|eram|era|eras|éramos|êreis|esse|esses|éssemos|êsseis|essem|er|eres|ermos|erdes|erem)';
const LATER = '(?:ei|ás|á|emos|eis|ão|ia|ias|íamos|íeis|iam)';
const OWN: readonly (readonly [RegExp, string])[] = [
  [new RegExp(`^(.*)(?:fiz${PAST}?|fez|f[aá]ço|faça(?:s|mos|m)?|faz|feit[oa]s?|far${LATER})$`), 'fazer'],
  [new RegExp(`^(.*)(?:diss${PAST}|digo|diga(?:s|mos|m)?|diz|dit[oa]s?|dir${LATER})$`), 'dizer'],
  [new RegExp(`^(.*)(?:troux${PAST}|trago|traga(?:s|mos|m)?|traz|trar${LATER})$`), 'trazer'],
  [new RegExp(`^(.*)(?:p[uô]s|pus${PAST}|ponho|ponha(?:s|mos|m)?|põe[sm]?|pomos|punha[sm]?|púnhamos|post[oa]s?|pondo|porem|por${LATER})$`), 'por'],
  [new RegExp(`^(.*)(?:t[ei]ve|tiv${PAST}|tenho|tenha(?:s|mos|m)?|t[eéê]ns?|t[eéê]m|tinha[sm]?|tínhamos|tid[oa]s?)$`), 'ter'],
  [new RegExp(`^(.*)(?:venho|venha(?:s|mos|m)?|v[eéê]ns?|v[eéê]m|vinha[sm]?|vínhamos|vind[oa]s?|vim|veio|vi${PAST})$`), 'vir'],
  [new RegExp(`^(.*)(?:vejo|veja(?:s|mos|m)?|vê[sm]?|veem|vi|viu|vimos|viram|visse[sm]?|vist[oa]s?)$`), 'ver'],
  [new RegExp(`^(quis|quer)(?:${PAST}|o|em|es)?$|^queira(?:s|mos|m)?$`), 'querer'],
  [new RegExp(`^(?:s[oô]ub${PAST}|sei|saiba(?:s|mos|m)?)$`), 'saber'],
  [new RegExp(`^(?:p[uô]d${PAST}|posso|possa(?:s|mos|m)?)$`), 'poder'],
  [new RegExp(`^(?:houv${PAST}|h[aá]|hei|hás|hão|haja(?:s|mos|m)?)$`), 'haver'],
  [new RegExp(`^(?:estou|está[so]?|estão|estiv${PAST}|esteve|esteja(?:s|mos|m)?)$`), 'estar'],
  [/^(?:sou|és|é|somos|sois|são|era[sm]?|éramos|seja(?:s|mos|m)?|f[uô]ra?[sm]?|foi|fui|fomos|foste|foram|fosse[sm]?|fôssemos|for(?:es|mos|em)?)$/, 'ser'],
  [/^(?:vou|vais|vai|vamos|ides|vão|ia[sm]?|íamos|vá[s]?|fui|foi|fomos|foste|foram|fosse[sm]?|for(?:es|mos|em)?)$/, 'ir'],
  [/^(?:dou|dás|dá|damos|dão|dê[sm]?|deem|deu|dei|deste|demos|deram|dera[sm]?|desse[sm]?)$/, 'dar'],
  [/^(.*)(?:peço|peça(?:s|mos|m)?)$/, 'pedir'], [/^(.*)(?:meço|meça(?:s|mos|m)?)$/, 'medir'], [/^(.*)(?:ouço|ouça(?:s|mos|m)?|oiço|oiça)$/, 'ouvir'], [/^(.*)(?:perco|perca(?:s|mos|m)?)$/, 'perder'], [/^(.*)(?:valho|valha(?:s|mos|m)?)$/, 'valer'],
];
const own = (word: string): string[] =>
  OWN.flatMap(([at, verb]) => {
    const it = at.exec(word);
    // Only the ones that are made of others have something in front.
    return it ? [verb === 'querer' ? verb : verb === 'por' && !it[1] ? 'pôr' : (it[1] ?? '') + verb] : [];
  });
/** How a noun or an adjective ends, and how the word it comes from does. */
const TURNS: readonly (readonly [RegExp, ...string[]])[] = [
  [/ões$/, 'ão'], [/ães$/, 'ão'], [/ãos$/, 'ão'], [/ãs$/, 'ã', 'ão'], [/ã$/, 'ão'],
  [/ais$/, 'al'], [/éis$/, 'el'], [/eis$/, 'el', 'il'], [/óis$/, 'ol'], [/uis$/, 'ul'], [/is$/, 'il'], [/ns$/, 'm'],
  [/eses$/, 'ês'], [/esas?$/, 'ês'], [/oras?$/, 'or'], [/onas?$/, 'ão'], [/oas?$/, 'ão'], [/eias?$/, 'eu'],
  [/as$/, 'a', 'o', ''], [/a$/, 'o', ''], [/es$/, 'e', ''], [/s$/, ''],
];
/** Ways to make a word smaller, larger or louder. */
const SIZES: readonly (readonly [RegExp, ...string[]])[] = [
  [/zinh[oa]s?$/, ''], [/quinh([oa])s?$/, 'c$1'], [/guinh([oa])s?$/, 'g$1'], [/inh([oa])s?$/, '$1', 'e', ''],
  [/quíssim[oa]s?$/, 'co'], [/bilíssim[oa]s?$/, 'vel'], [/guíssim[oa]s?$/, 'go'], [/císsim[oa]s?$/, 'z'], [/íssim[oa]s?$/, 'o', 'e', ''],
  [/amente$/, 'o', 'a'], [/mente$/, ''],
];
const turned = (word: string, rules: typeof TURNS): string[] => rules.flatMap(([from, ...to]) => (from.test(word) ? to.map((it) => word.replace(from, it)) : []));

const LITTLE = 'me|te|se|lhe|lhes|nos|vos|o|a|os|as|lo|la|los|las|no|na|mo|ma|to|ta|lho|lha|lhos|lhas|mos|mas|tos|tas';
const BEHIND = new RegExp(`^(.+?)-(${LITTLE})(?:-(${LITTLE}))?(?:-(ei|ás|á|emos|eis|ão|ia|ias|íamos|íeis|iam))?$`);

function portuguese(word: string): Guess[] {
  // “Dir-se-ia” is “diria” with something in the middle, and “fazê-lo” has lost a letter to what comes after it.
  const [, verb, little, , end] = BEHIND.exec(word) ?? [];
  if (verb) {
    if (end) return [{ word: verb + end, kind: 'verb' }, ...portuguese(verb + end)];
    const l = /^l[oa]/.test(little!) && ([[/á$/, 'ar'], [/ê$/, 'er'], [/ô$/, 'or'], [/i$/, 'ir'], [/$/, 's'], [/$/, 'z']] as const).filter(([at]) => at.test(verb)).map(([at, to]) => verb.replace(at, to));
    const some = l || [verb, ...(/mo$/.test(verb) ? [`${verb}s`] : [])];
    return some.flatMap((it) => [{ word: it, kind: 'verb' as const }, ...portuguese(it).filter((g) => g.kind === 'verb')]);
  }
  const verbs = ENDINGS.flatMap(([end, verb]) => {
    const stem = word.slice(0, -end.length);
    if (!word.endsWith(end) || stem.length < (end.length > 2 ? 1 : 2)) return [];
    return [...new Set([stem, ...respelt(stem, end, verb)])].map((it) => it + verb);
  });
  // “Conduz” has no ending at all, and “passeia” comes from “passear”.
  if (/uz$/.test(word)) verbs.push(`${word}ir`);
  const walk = /^(.+)ei(?:o|as?|am|e[sm]?)$/.exec(word);
  if (walk) verbs.push(`${walk[1]}ear`, `${walk[1]}iar`);
  const names = turned(word, TURNS);
  // “Casinhas” is one of many, and small as well.
  const sizes = turned(word, SIZES);
  return [...all('verb', ...own(word)), ...all('any', ...names), ...all('verb', ...verbs), ...all('any', ...sizes)];
}

/* Both --------------------------------------------------------------------------------------------- */

/** Everything a word may come from, the likeliest first. */
export function guesses(word: string, tongue: Tongue): Guess[] {
  const it = word.toLowerCase().replace(/[’‘ʼ]/g, "'");
  const seen = new Set<string>();
  return (tongue === 'pt' ? portuguese(it) : english(it)).filter((g) => {
    const name = `${g.kind} ${g.word}`;
    return g.word !== it && !seen.has(name) && seen.add(name);
  });
}

/** “Good-humoured” is in no dictionary, and both halves of it are. */
export const halves = (word: string): string[] => (/[-‐‑]/.test(word) ? word.split(/[-‐‑]/).filter((it) => it.length > 1) : []);
