/**
 * Reads HTML and XHTML without a browser. Books come from anywhere, so nothing in them is ever run or loaded: what comes
 * out of here is only names and words, and `blocks.ts` picks what it knows from that.
 */

export interface El {
  name: string;
  attrs: Record<string, string>;
  kids: (El | string)[];
}

/** Nothing can be inside of these. */
const EMPTY = new Set(['br', 'hr', 'img', 'image', 'link', 'meta', 'input', 'col', 'wbr', 'source', 'area', 'base', 'embed', 'track', 'param', 'basefont', 'frame', 'mbp:pagebreak']);
/** What is inside of these is not meant to be read. */
const DEAF = new Set(['script', 'style']);
/** A paragraph ends where one of these begins, even if nobody says so. */
const BLOCKS = 'p div h1 h2 h3 h4 h5 h6 ul ol dl table blockquote pre hr section article aside header footer nav figure address center form main hgroup';
const ENDS: Record<string, readonly string[]> = {
  ...Object.fromEntries(BLOCKS.split(' ').map((name) => [name, ['p']])),
  li: ['li', 'p'], dt: ['dt', 'dd', 'p'], dd: ['dt', 'dd', 'p'], tr: ['tr', 'td', 'th', 'p'], td: ['td', 'th', 'p'], th: ['td', 'th', 'p'], option: ['option'],
};
/** But it does not reach any further out than this. */
const WALLS = new Set(['ul', 'ol', 'dl', 'table', 'blockquote', 'div', 'section', 'td', 'th', 'body', 'article', 'figure', 'aside', 'li']);

/** The letters from 160 to 255, in their order, and a few more that printers like. */
const LATIN = 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml';
const GREEK = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigmaf sigma tau upsilon phi chi psi omega';
const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  ensp: '\u2002', emsp: '\u2003', thinsp: '\u2009', zwnj: '\u200c', zwj: '\u200d', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„',
  dagger: '†', Dagger: '‡', bull: '•', hellip: '…', permil: '‰', prime: '′', Prime: '″', lsaquo: '‹', rsaquo: '›', euro: '€', trade: '™', minus: '−', larr: '←', uarr: '↑', rarr: '→', darr: '↓', infin: '∞', ne: '≠', le: '≤', ge: '≥', asymp: '≈', radic: '√', sum: '∑', OElig: 'Œ', oelig: 'œ', Scaron: 'Š', scaron: 'š', Yuml: 'Ÿ', fnof: 'ƒ', circ: 'ˆ', tilde: '˜', frasl: '⁄', loz: '◊', spades: '♠', clubs: '♣', hearts: '♥', diams: '♦',
  ...Object.fromEntries(LATIN.split(' ').map((name, i) => [name, String.fromCharCode(160 + i)])),
  ...Object.fromEntries(GREEK.split(' ').flatMap((name, i) => [[name, String.fromCharCode(945 + i)], [name[0]!.toUpperCase() + name.slice(1), String.fromCharCode(913 + i)]])),
};

/** Puts letters where the text only has their names or numbers. */
export const spelt = (text: string): string =>
  !text.includes('&') ? text : text.replace(/&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|([A-Za-z][A-Za-z\d]{1,9}));?/g, (all, ten?: string, sixteen?: string, name?: string) => {
    if (name) return NAMED[name] ?? all;
    const code = ten ? Number(ten) : parseInt(sixteen!, 16);
    return code > 0 && code < 0x110000 && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '';
  });

const ATTRS = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
/** An address book does not care which prefix somebody has given to HTML. Other people's prefixes say something. */
const plain = (name: string) => name.toLowerCase().replace(/^(?:x?html|h|svg|opf|dc|ncx|container|fb|xlink):(?=.)/, '');

/** Reads all of it. The answer has no name and holds whatever was on the outside. */
export function markup(text: string): El {
  const root: El = { name: '', attrs: {}, kids: [] };
  const open: El[] = [root];
  const words = (from: number, to: number) => {
    if (to > from) open.at(-1)!.kids.push(spelt(text.slice(from, to)));
  };
  /** Closes the nearest one of those, and everything in it. */
  const close = (names: readonly string[], walls?: Set<string>) => {
    for (let i = open.length - 1; i > 0; i--) {
      if (names.includes(open[i]!.name)) {
        open.length = i;
        return true;
      }
      if (walls?.has(open[i]!.name)) return false;
    }
    return false;
  };

  let at = 0;
  while (at < text.length) {
    const next = text.indexOf('<', at);
    if (next < 0) break;
    const sign = text[next + 1];
    if (sign === '!' || sign === '?') {
      words(at, next);
      if (text.startsWith('<!--', next)) at = after('-->', next + 4);
      else if (text.startsWith('<![CDATA[', next)) {
        at = after(']]>', next + 9);
        open.at(-1)!.kids.push(text.slice(next + 9, Math.max(next + 9, at - 3)));
      } else if (sign === '!' && /^<!DOCTYPE[^>[]*\[/i.test(text.slice(next, next + 400))) at = after(']>', next);
      else at = after('>', next);
      continue;
    }
    const end = sign === '/' || (sign && /[a-zA-Z_]/.test(sign)) ? ends(next + 1) : -1;
    if (end < 0) {
      // It is only a sign, as in 3 < 4.
      words(at, next + 1);
      at = next + 1;
      continue;
    }
    words(at, next);
    at = end + 1;
    if (sign === '/') {
      const name = plain(text.slice(next + 2, end).trim());
      close([name]);
      continue;
    }
    const inside = text.slice(next + 1, end);
    const [long] = /^[^\s/>]+/.exec(inside)!;
    const name = plain(long);
    const attrs: Record<string, string> = {};
    for (const [, key, a, b, c] of inside.slice(long.length).matchAll(ATTRS)) attrs[key!.toLowerCase()] ??= spelt(a ?? b ?? c ?? '');
    if (ENDS[name]) while (close(ENDS[name], WALLS));
    const it: El = { name, attrs, kids: [] };
    open.at(-1)!.kids.push(it);
    if (EMPTY.has(name) || inside.endsWith('/')) continue;
    if (DEAF.has(name)) {
      const over = new RegExp(`</${long}\\s*>`, 'ig');
      over.lastIndex = at;
      const found = over.exec(text);
      it.kids.push(text.slice(at, found?.index ?? text.length));
      at = found ? over.lastIndex : text.length;
      continue;
    }
    open.push(it);
  }
  words(at, text.length);
  return root;

  function after(what: string, from: number): number {
    const i = text.indexOf(what, from);
    return i < 0 ? text.length : i + what.length;
  }
  /** Where a tag is over. There may be a > in between quotes. */
  function ends(from: number): number {
    let quote = '';
    for (let i = from; i < text.length; i++) {
      const c = text[i]!;
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '>') return i;
      else if ((c === '"' || c === "'") && text[i - 1] === '=') quote = c;
      else if (c === '<') return -1;
    }
    return -1;
  }
}

/** Everything inside of it with one of these names, in the order of the text. */
export function* every(el: El, ...names: string[]): Generator<El> {
  for (const kid of el.kids) {
    if (typeof kid === 'string') continue;
    if (names.includes(kid.name)) yield kid;
    yield* every(kid, ...names);
  }
}
export const first = (el: El, ...names: string[]): El | undefined => every(el, ...names).next().value ?? undefined;

/** All the words in it, one after the other. */
export const wordsOf = (el: El | string): string => (typeof el === 'string' ? el : DEAF.has(el.name) ? '' : el.kids.map(wordsOf).join(''));
/** The same, without the spaces that are only there because somebody wanted to have a tidy file. */
export const tidy = (text: string): string => text.replace(/[\s\u2060\ufeff\u00ad]+/g, (s) => (/\s/.test(s) ? ' ' : '')).trim();
