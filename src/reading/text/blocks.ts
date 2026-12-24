import { type El, tidy, wordsOf } from './markup.ts';
import { type Sheet, styleOf } from './styles.ts';

/**
 * What a book is made of once nobody can tell any more whether it was an EPUB, a PDF or a plain text: paragraphs, one
 * after the other. Everything that reads, turns pages, searches or speaks works with these.
 */

/** How a few words look. They can be more than one of these. */
export const LOOK = { italic: 1, bold: 2, small: 4, raised: 8, lowered: 16, code: 32, /** Nobody reads this one aloud, like the number of a note. */ mute: 64 } as const;

/** Some words that look the same. */
export interface Run {
  text: string;
  look?: number;
  /** Where it leads: `note:` and a place in this book, `in:` and a place in it, or an address. */
  to?: string;
}

export type Kind = 'p' | 'h' | 'li' | 'pre' | 'row' | 'rule' | 'picture';
export interface Block {
  kind: Kind;
  /** A line break inside of it is a `\n`. */
  runs: Run[];
  /** How important a heading is, from 1 to 6. How deep something in a list is. The number of the table a row is in. */
  level?: number;
  /** How many quotes it is in. */
  quote?: number;
  align?: 'center' | 'right';
  /** What stands in front of something in a list. */
  mark?: string;
  /** How many runs each cell of a row has. */
  cells?: number[];
  /** Where the picture is, and what it shows. */
  src?: string;
  alt?: string;
}

/** A book as one long strip, and everything in it that something can lead to: `file#id` and the number of a block. */
export interface Strip {
  blocks: Block[];
  places: Map<string, number>;
}

export const textOf = (block: Block): string => block.runs.map((r) => r.text).join('');

const BOLD = new Set(['b', 'strong']);
const ITALIC = new Set(['i', 'em', 'cite', 'dfn', 'var', 'address']);
const CODE = new Set(['code', 'kbd', 'samp', 'tt']);
/** These begin something new. */
const BLOCK = new Set(['p', 'div', 'section', 'article', 'aside', 'header', 'footer', 'main', 'body', 'html', 'center', 'address', 'figure', 'figcaption', 'dl', 'dt', 'dd', 'ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'caption', 'pre', 'hgroup', 'form', 'fieldset', 'details', 'summary', 'title-page', 'epigraph', 'poem', 'stanza', 'text-author', 'subtitle', 'empty-line']);
/** Nobody needs any of this to read a book. */
const NEVER = new Set(['script', 'style', 'head', 'title', 'template', 'noscript', 'iframe', 'object', 'audio', 'video', 'nav', 'rt', 'rp', 'math-annotation', 'button', 'select', 'input', 'textarea', 'mbp:pagebreak']);
const HEADING = /^h([1-6])$/;
/** All that stands between the lines of a note, or of a page that was printed somewhere else. */
const NOTE = /^[\[({]?\s*(?:\d{1,4}|[*†‡§]{1,3}|[a-z])\s*[\])}]?$/;

/** Puts one address on top of another, the way files in a book refer to each other. */
export function resolved(base: string, href: string): string {
  const [path = '', hash] = href.split('#') as [string, string?];
  let clean = path;
  try {
    clean = decodeURIComponent(path);
  } catch {
    // Somebody has a % in a file name. It means what it says.
  }
  const parts = clean ? [...(clean.startsWith('/') ? [] : base.split('/').slice(0, -1)), ...clean.split('/')] : base.split('/');
  const all: string[] = [];
  for (const it of parts) {
    if (it === '..') all.pop();
    else if (it && it !== '.') all.push(it);
  }
  return all.join('/') + (hash === undefined ? '' : `#${hash}`);
}

interface Around {
  look: number;
  to?: string;
  quote: number;
  align?: 'center' | 'right';
  list: number;
  heading?: number;
  pre?: boolean;
}

/** Adds what is in one file to the strip. `path` is what that file is called in the book. */
export function blocksOf(root: El, path: string, sheet: Sheet = new Map(), strip: Strip = { blocks: [], places: new Map() }): Strip {
  const { blocks, places } = strip;
  let now: Block | null = null;
  /** Something that wants to be found, and has nothing to stand on yet. */
  let waiting: string[] = [path];
  let marks: string[] = [];
  /** Something in a list that begins with something else, like a poem. */
  let item: Pick<Block, 'mark' | 'level'> | null = null;
  let tables = blocks.reduce((most, b) => (b.kind === 'row' ? Math.max(most, b.level!) : most), 0);

  const put = (block: Block) => {
    for (const it of waiting) if (!places.has(it)) places.set(it, blocks.length);
    waiting = [];
    blocks.push(block);
  };
  /** Whatever has been collected is a paragraph now. */
  const end = () => {
    const it = now;
    now = null;
    if (!it) return;
    trim(it);
    if (it.kind === 'li' && !it.runs.length) item = { mark: it.mark, level: it.level };
    if (!it.runs.length) return;
    if (item && it.kind === 'p') Object.assign(it, { kind: 'li', ...item });
    item = null;
    put(it);
  };
  const begin = (kind: Kind, around: Around, more: Partial<Block> = {}): Block => {
    end();
    now = { kind, runs: [], ...(around.quote && { quote: around.quote }), ...(around.align && { align: around.align }), ...more };
    return now;
  };
  const words = (text: string, { look, to, pre }: Around) => {
    if (!now) return;
    const it = pre ? text.replace(/\r\n?/g, '\n') : text.replace(/[ \t\r\n\f]+/g, ' ');
    if (!it) return;
    const last = now.runs.at(-1);
    if (last && (last.look ?? 0) === look && last.to === to) last.text += it;
    else now.runs.push({ text: it, ...(look && { look }), ...(to && { to }) });
  };

  const walk = (el: El | string, around: Around): void => {
    if (typeof el === 'string') {
      if (!now) {
        if (!/[^\s\u00a0\u2060\ufeff]/.test(el)) return;
        begin(around.heading ? 'h' : around.pre ? 'pre' : 'p', around, around.heading ? { level: around.heading } : undefined);
      }
      return words(el, around);
    }
    const { name, attrs, kids } = el;
    if (NEVER.has(name) || attrs.hidden !== undefined) return;
    const type = `${attrs['epub:type'] ?? ''} ${attrs.role ?? ''}`;
    // The page numbers of some printed copy, and the way back from a note. In here, there is another one.
    if (/pagebreak|backlink/.test(type)) return;
    const style = styleOf(el, sheet);
    if (style.hidden) return;
    for (const id of [attrs.id, name === 'a' ? attrs.name : undefined]) if (id) waiting.push(`${path}#${id}`);
    // Whoever wants to get to a word in the middle of a paragraph gets to the paragraph.
    if (now && waiting.length) {
      for (const it of waiting) if (!places.has(it)) places.set(it, blocks.length);
      waiting = [];
    }

    const inner: Around = { ...around };
    if (style.align) inner.align = style.align;
    else if (name === 'center') inner.align = 'center';
    const set = (flag: number, on?: boolean) => {
      if (on !== undefined) inner.look = on ? inner.look | flag : inner.look & ~flag;
    };
    set(LOOK.italic, style.italic ?? (ITALIC.has(name) || name === 'emphasis' || undefined));
    set(LOOK.bold, style.bold ?? (BOLD.has(name) || undefined));
    set(LOOK.small, style.small);
    set(LOOK.code, CODE.has(name) || undefined);
    set(LOOK.raised, name === 'sup' || style.raised === 1 || undefined);
    set(LOOK.lowered, name === 'sub' || style.raised === -1 || undefined);
    const all = (some: Around = inner) => kids.forEach((kid) => walk(kid, some));

    const h = HEADING.exec(name);
    if (h || name === 'subtitle') {
      const level = h ? Number(h[1]) : 4;
      // How a heading looks is up to whoever has it on the page. Only what is in italics means something.
      begin('h', { ...inner, align: undefined }, { level });
      all({ ...inner, look: inner.look & ~(LOOK.bold | LOOK.small), heading: level });
      return end();
    }
    switch (name) {
      case 'br':
        if (now) words('\n', { ...around, pre: true });
        return;
      case 'hr':
      case 'empty-line':
        end();
        if (blocks.length && blocks.at(-1)!.kind !== 'rule') put({ kind: 'rule', runs: [] });
        return;
      case 'img':
      case 'image': {
        const src = attrs.src ?? attrs.href ?? attrs['xlink:href'] ?? attrs['l:href'];
        const alt = tidy(attrs.alt ?? attrs.title ?? '');
        // A small one in the middle of a line is a letter or a sign, and its other name says which.
        if (now && textOf(now).trim()) return alt && alt.length < 24 ? words(alt, around) : undefined;
        const { align } = around;
        now = null;
        if (src && !/^(?:https?|data):/i.test(src)) put({ kind: 'picture', runs: [], src: resolved(path, src), ...(alt && { alt }), ...(align && { align }) });
        return;
      }
      case 'a': {
        const to = target(el, type);
        if (to) inner.to = to;
        if (to?.startsWith('note:')) inner.look |= LOOK.raised | LOOK.mute;
        return all();
      }
      case 'q':
        words('“', around);
        all();
        return words('”', around);
      case 'pre': {
        begin('pre', inner);
        all({ ...inner, pre: true, look: inner.look & ~LOOK.code });
        return end();
      }
      case 'blockquote':
      case 'epigraph':
      case 'cite-block':
        end();
        all({ ...inner, quote: around.quote + 1 });
        return end();
      case 'ul':
      case 'ol': {
        end();
        const before = marks;
        const from = Number(attrs.start) || 1;
        marks = name === 'ol' ? Array.from({ length: kids.length }, (_, i) => `${i + from}.`) : [];
        all({ ...inner, list: around.list + 1 });
        end();
        marks = before;
        return;
      }
      case 'li': {
        begin('li', inner, { level: Math.max(1, around.list), mark: marks.shift() ?? '•' });
        all();
        end();
        item = null;
        return;
      }
      case 'table':
        end();
        tables++;
        all({ ...inner, align: undefined });
        return end();
      case 'tr': {
        const row = begin('row', inner, { level: tables, cells: [] });
        const cells = kids.filter((kid): kid is El => typeof kid !== 'string' && (kid.name === 'td' || kid.name === 'th'));
        for (const cell of cells) {
          const from = row.runs.length;
          // A cell may well have paragraphs in it, but a row stays in one piece.
          now = { kind: 'row', runs: [] };
          const part = now;
          cell.kids.forEach((kid) => flat(kid, { ...inner, look: cell.name === 'th' ? inner.look | LOOK.bold : inner.look }));
          trim(part);
          row.runs.push(...part.runs);
          row.cells!.push(row.runs.length - from);
        }
        now = null;
        if (row.runs.length) put(row);
        return;
      }
    }
    // In a book by Standard Ebooks, the name of a chapter comes right after its number.
    if (name === 'hgroup') {
      end();
      let level = 2;
      for (const kid of kids) {
        if (typeof kid === 'string') continue;
        const its = HEADING.exec(kid.name);
        if (its) level = Number(its[1]);
        walk(its ? kid : { ...kid, name: `h${Math.min(6, level + 1)}` }, inner);
      }
      return;
    }
    if (!BLOCK.has(name)) return all();
    // Something in a list or a heading that brings its own paragraphs: the first one is still that.
    const kept: Block | null = now;
    if (kept && !textOf(kept).trim() && (kept.kind === 'li' || kept.kind === 'h')) return all();
    end();
    all();
    end();
  };
  /** Everything in there in one line. */
  const flat = (el: El | string, around: Around): void => {
    if (typeof el === 'string') return words(el, around);
    if (now && textOf(now).trim() && BLOCK.has(el.name)) words(' ', around);
    if (el.name === 'table' || el.name === 'tr') return words(wordsOf(el), around);
    if (BLOCK.has(el.name)) return el.kids.forEach((kid) => flat(kid, around));
    walk({ ...el, name: el.name === 'img' ? 'span' : el.name }, around);
  };
  /** Where a link leads, if anybody can follow it from here. */
  const target = (el: El, type: string): string | undefined => {
    const href = el.attrs.href ?? el.attrs['xlink:href'] ?? el.attrs['l:href'];
    if (!href) return;
    if (/^(?:https?|mailto):/i.test(href)) return href;
    if (/^[a-z][a-z\d+.-]*:/i.test(href)) return;
    const to = resolved(path, href);
    const says = tidy(wordsOf(el));
    const note = /noteref/.test(type) || el.attrs.type === 'note' || (href.includes('#') && NOTE.test(says));
    return `${note ? 'note' : 'in'}:${to}`;
  };

  walk(root, { look: 0, quote: 0, list: 0 });
  end();
  // Something at the very end that has nothing after it.
  for (const it of waiting) if (!places.has(it)) places.set(it, Math.max(0, blocks.length - 1));
  return strip;
}

/** Takes the spaces away that are at the beginning, at the end, twice, or next to the end of a line. */
function trim(block: Block): void {
  if (block.kind === 'pre') {
    const text = textOf(block);
    if (!text.trim()) block.runs = [];
    return;
  }
  let before = ' ';
  for (const run of block.runs) {
    let out = '';
    for (const c of run.text) {
      if (c === ' ' && (before === ' ' || before === '\n')) continue;
      if (c === '\n' && before === ' ') out = out.replace(/ $/, '');
      if (c === '\n' && !out && before === ' ') continue;
      out += c;
      before = c;
    }
    run.text = out;
  }
  while (block.runs.length) {
    const last = block.runs.at(-1)!;
    last.text = last.text.replace(/[ \n]+$/, '');
    if (last.text) break;
    block.runs.pop();
  }
  block.runs = block.runs.filter((r) => r.text);
  if (!/[^\s\u00a0\u2060\ufeff\u200b]/.test(textOf(block))) block.runs = [];
}
