/**
 * Lays out JSON, or packs it tightly, and says in plain words where it goes wrong.
 *
 * The browser could do that as well, but it would change things on the way: 12345678901234567890 comes back with other
 * digits, 1.0 as 1, and of two names that are the same only the last one is left. In here, whatever is between the
 * spaces stays the way somebody has written it. It also goes as deep as it likes, because nothing in here calls itself.
 */

/** Where something is wrong, counted the way editors do: from one. */
export interface Fault {
  /** What is wrong, for people. */
  says: string;
  /** The same place, counted from the beginning of everything. */
  at: number;
  line: number;
  column: number;
  /** The part of that line around it, and how many letters of it come before. */
  near: string;
  before: number;
}
export interface Laid {
  text: string;
  /** What is good to know although nothing is wrong. */
  notes: string[];
}

class Wrong extends Error {
  constructor(readonly at: number, readonly says: string) {
    super(says);
  }
}

/** Which line a place is in, and which letter of that line it is. An emoji is one letter, not two. */
export function whereabouts(text: string, at: number): Omit<Fault, 'says' | 'at'> {
  let [line, start] = [1, 0];
  const ends = /\r\n|[\r\n]/g;
  for (let m = ends.exec(text); m && m.index + m[0].length <= at; m = ends.exec(text)) {
    line++;
    start = m.index + m[0].length;
  }
  ends.lastIndex = start;
  const end = ends.exec(text)?.index ?? text.length;
  let [from, to] = [Math.max(start, at - 32), Math.min(end, at + 32)];
  // Not through the middle of an emoji.
  if (from > start && /[\udc00-\udfff]/.test(text[from]!)) from++;
  if (to < end && /[\udc00-\udfff]/.test(text[to]!)) to--;
  return { line, column: [...text.slice(start, at)].length + 1, near: text.slice(from, Math.max(from, to)).replace(/\t/g, ' '), before: Math.min(at, Math.max(from, to)) - from };
}

const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
/** Everything up to the next thing that means something. */
const WORD = /[^\s,:[\]{}"]+/y;
/** As far as a text goes without anything special in it. */
const PLAIN = /[^"\\\u0000-\u001f]*/y;
const SPACE = /[ \t\r\n]*/y;
/** What other languages say for it. */
const MEANT: Record<string, string> = { True: 'true', False: 'false', TRUE: 'true', FALSE: 'false', None: 'null', NULL: 'null', Null: 'null', nil: 'null', undefined: 'null' };

const take = (what: RegExp, text: string, at: number): string => {
  what.lastIndex = at;
  return what.exec(text)?.[0] ?? '';
};
const short = (word: string) => (word.length > 24 ? `${[...word].slice(0, 24).join('')}…` : word);

/** What is wrong with something that is neither a text nor a list nor anything else. */
function odd(text: string, at: number): Wrong {
  const c = text[at]!;
  if (c === "'") return new Wrong(at, 'JSON wants double quotes, not single ones.');
  if (/[“”„«»‘’]/.test(c)) return new Wrong(at, 'These are the curly quotes of a word processor. JSON only knows the straight ones.');
  if (text.startsWith('//', at) || text.startsWith('/*', at) || c === '#') return new Wrong(at, 'This looks like a comment. JSON has none.');
  if (c === ',') return new Wrong(at, 'There is a comma, and nothing in front of it.');
  if (c === ':') return new Wrong(at, 'A colon only comes after a name, and there is none here.');
  const word = take(WORD, text, at);
  if (MEANT[word]) return new Wrong(at, `JSON does not know ${word}. It says ${MEANT[word]}.`);
  if (/^[+-]?(NaN|Infinity)$/.test(word)) return new Wrong(at, `JSON has no number called ${word}.`);
  if (/^\+[\d.]/.test(word)) return new Wrong(at, 'A number cannot begin with a plus.');
  if (/^-?0[xXoObB]/.test(word)) return new Wrong(at, `${short(word)} is a number that only programs write. JSON wants it with ordinary digits.`);
  if (/^-?0\d/.test(word)) return new Wrong(at, 'A number cannot begin with a zero, unless a point comes after it.');
  if (/^-?\./.test(word)) return new Wrong(at, 'A number needs a digit in front of its point.');
  if (/^-?\d+\.(\D|$)/.test(word)) return new Wrong(at, 'A number needs a digit after its point.');
  if (/^-?\d/.test(word)) return new Wrong(at, `${short(word)} is not a number.`);
  return new Wrong(at, word ? `${short(word)} needs double quotes around it, if it is a text.` : `${c} has no meaning here.`);
}

/** The end of the text that begins at `at`. */
function quoted(text: string, at: number): number {
  let i = at + 1;
  for (;;) {
    i += take(PLAIN, text, i).length;
    const c = text[i];
    if (c === '"') return i + 1;
    if (c === undefined) throw new Wrong(at, 'A text begins here and never ends. Its second quote is missing.');
    if (c !== '\\') throw new Wrong(i, c === '\n' || c === '\r' ? 'The line ends in the middle of a text. Either a quote is missing, or there should be \\n instead.' : c === '\t' ? 'There is a tab in the middle of a text. JSON wants \\t for that.' : 'There is a letter here that nobody can see, and JSON does not allow it in a text.');
    const next = text[i + 1];
    if (next === 'u') {
      if (!/^[\da-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) throw new Wrong(i, 'After \\u there have to be four digits, from 0 to 9 and from a to f.');
      i += 6;
    } else if (next !== undefined && '"\\/bfnrt'.includes(next)) i += 2;
    else throw new Wrong(i, next === undefined ? 'The text ends right after a backslash.' : `\\${/\s/.test(next) ? '' : next} means nothing in JSON. If you want a backslash, write two of them.`);
  }
}

/** With an `indent`, every value gets a line of its own. Without one, there is not a single space too many. */
function walk(text: string, indent: string | null): Laid {
  const out: string[] = [];
  const notes: string[] = [];
  /** What is open at the moment: where it began, and which names were in it. */
  const open: { at: number; list: boolean; names: Set<string> | null }[] = [];
  const twice = new Map<string, number>();
  const line = () => (indent === null ? '' : `\n${indent.repeat(open.length)}`);
  let i = 0;
  if (text[0] === '\ufeff') {
    i = 1;
    notes.push('There was a mark at the very beginning that nobody can see. I have left it out, because many programs stumble over it.');
  }
  /** What has to come next. `first` is when it may also be over already. */
  let want: 'value' | 'first' | 'name' | 'after' = 'value';
  let comma = 0;
  for (;;) {
    i += take(SPACE, text, i).length;
    const c = text[i];
    const top = open.at(-1);
    if (c === undefined) {
      if (want === 'after' && !top) break;
      if (!top) throw new Wrong(i, 'There is nothing in it.');
      const { line: from } = whereabouts(text, top.at);
      throw new Wrong(i, `It ends too soon. The ${top.list ? '[' : '{'} from line ${from} still needs its ${top.list ? ']' : '}'}.`);
    }
    if (want === 'after') {
      if (!top) throw new Wrong(i, 'It is already complete here, but something comes after it.');
      if (c === ',') {
        out.push(',', line());
        comma = i++;
        want = top.list ? 'value' : 'name';
        continue;
      }
      if (c !== '}' && c !== ']') throw /^(\/[/*]|#)/.test(text.slice(i, i + 2)) ? odd(text, i) : new Wrong(i, c === ':' ? 'There is one colon too many.' : 'There has to be a comma in front of this.');
    }
    if (c === '}' || c === ']') {
      if (!top) throw new Wrong(i, `There is a ${c}, but nothing has begun that it could end.`);
      if (top.list !== (c === ']')) throw new Wrong(i, `There is a ${c}, but the ${top.list ? '[' : '{'} from line ${whereabouts(text, top.at).line} comes first. It needs a ${top.list ? ']' : '}'}.`);
      const empty = want === 'first';
      if (want === 'value' || (want === 'name' && comma)) throw new Wrong(comma, 'There is a comma, and nothing comes after it.');
      open.pop();
      if (!empty && want === 'after') out.push(line());
      out.push(c);
      i++;
      want = 'after';
      continue;
    }
    if (want === 'first' && !top!.list) want = 'name';
    if (want === 'name') {
      if (c !== '"') {
        const word = take(WORD, text, i);
        throw /^[\w$-]+$/.test(word) ? new Wrong(i, `The name ${short(word)} needs double quotes around it.`) : c === '{' || c === '[' ? new Wrong(i, 'There has to be a name first, and a colon.') : odd(text, i);
      }
      const end = quoted(text, i);
      const raw = text.slice(i, end);
      const name = raw.includes('\\') ? (JSON.parse(raw) as string) : raw.slice(1, -1);
      if (top!.names!.has(name)) twice.set(name, whereabouts(text, i).line);
      top!.names!.add(name);
      out.push(raw);
      i = end + take(SPACE, text, end).length;
      if (text[i] !== ':') throw new Wrong(Math.min(i, text.length), `After the name ${short(name)} there has to be a colon.`);
      out.push(indent === null ? ':' : ': ');
      i++;
      want = 'value';
      // Whoever forgets the value gets told about the value, and not about a comma from long ago.
      const next = i + take(SPACE, text, i).length;
      if (text[next] === ',' || text[next] === '}') throw new Wrong(next, `The name ${short(name)} has no value.`);
      continue;
    }
    if (c === '{' || c === '[') {
      open.push({ at: i++, list: c === '[', names: c === '{' ? new Set() : null });
      out.push(c);
      const next = text[i + take(SPACE, text, i).length];
      if (next !== (c === '{' ? '}' : ']')) out.push(line());
      want = 'first';
      comma = 0;
      continue;
    }
    if (c === '"') {
      const end = quoted(text, i);
      out.push(text.slice(i, end));
      i = end;
    } else {
      const word = take(WORD, text, i);
      if (word !== 'true' && word !== 'false' && word !== 'null' && take(NUMBER, text, i) !== word) throw odd(text, i);
      if (!word) throw odd(text, i);
      out.push(word);
      i += word.length;
    }
    want = 'after';
  }
  const [[name, where] = []] = twice;
  if (name !== undefined) notes.push(`The name ${short(name)} is in the same place twice, the second time in line ${where}. Most programs only see the last one.${twice.size > 1 ? ` It is not the only one: there are ${twice.size} of them.` : ''}`);
  return { text: out.join(''), notes };
}

export function lay(text: string, indent: string | null): Laid | { fault: Fault } {
  try {
    return walk(text, indent);
  } catch (e) {
    if (e instanceof Wrong) return { fault: { says: e.says, at: e.at, ...whereabouts(text, e.at) } };
    throw e;
  }
}
