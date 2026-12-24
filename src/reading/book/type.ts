import { h, type Kid } from '../../casa/dom';
import { type Block, LOOK, type Run } from '../text/blocks';
import { type Chapter, offsets } from '../text/chapters';

/** Sets a chapter in type: from paragraphs to a page a browser can show. Nothing from a book is ever taken over as HTML. */

/** A piece of text on the page, and which letter of the chapter it begins with. */
export interface Piece {
  node: Text;
  from: number;
}
export interface Typeset {
  el: HTMLElement;
  /** In the order they are read. */
  pieces: Piece[];
  /** The element of every block. */
  blocks: HTMLElement[];
}
export interface Setting {
  lang: string;
  /** Gets the picture with that name, about that wide, and says when it is there. */
  picture(src: string, into: HTMLImageElement): void;
  /** Each page is one picture. */
  scanned: boolean;
}

/** Names of links in a book can have anything in them. */
const inside = (to: string) => `#${encodeURIComponent(to)}`;

function wrapped(node: Text, { look = 0, to }: Run): Node {
  let it: Node = node;
  const wrap = (tag: 'code' | 'small' | 'em' | 'strong' | 'sup' | 'sub') => (it = h(tag, null, it));
  if (look & LOOK.code) wrap('code');
  if (look & LOOK.small) wrap('small');
  if (look & LOOK.italic) wrap('em');
  if (look & LOOK.bold) wrap('strong');
  if (look & LOOK.raised) wrap('sup');
  if (look & LOOK.lowered) wrap('sub');
  if (to) {
    const out = /^https?:/.test(to);
    it = h('a', out ? { href: to, target: '_blank', rel: 'noopener noreferrer' } : { href: inside(to), 'data-to': to, ...(to.startsWith('note:') && { class: 'note' }) }, it);
  }
  return it;
}

/** Lines of dots or stars between two parts of a chapter become the same small ornament everywhere. */
const ORNAMENT = '❧';

export function typeset(chapter: Chapter, { lang, picture, scanned }: Setting): Typeset {
  const pieces: Piece[] = [];
  const blocks: HTMLElement[] = [];
  const starts = offsets(chapter);
  const el = h('div', { class: scanned ? 'text scans' : 'text', lang });
  /** Puts the words of a block somewhere, and remembers which letters they are. */
  const words = (runs: readonly Run[], from: number): Node[] =>
    runs.map((run) => {
      const node = document.createTextNode(run.text);
      pieces.push({ node, from });
      from += run.text.length;
      return wrapped(node, run);
    });
  let table: { el: HTMLTableElement; level?: number } | null = null;
  // How large a heading is, is up to the book. How deep it is in there is for whoever cannot see that, so it goes down one step at a time.
  const levels = [...new Set(chapter.blocks.filter((b) => b.kind === 'h').map((b) => b.level ?? 1))].sort();
  let deep = 2;
  let last: Block | null = null;
  chapter.blocks.forEach((block, i) => {
    const from = starts[i]!;
    const { kind, runs, level = 1, quote = 0, align } = block;
    if (kind !== 'row') table = null;
    let it: HTMLElement;
    if (kind === 'row') {
      if (!table || table.level !== block.level) {
        table = { el: h('table'), level: block.level };
        el.append(table.el);
      }
      const all = words(runs, from);
      const cells = block.cells ?? [all.length];
      it = h('tr', null, cells.map((many) => h('td', null, all.splice(0, many) as Kid[])));
      table.el.append(it);
    } else {
      if (kind === 'h') {
        deep = Math.min(6, deep + 1, levels.indexOf(level) + 3);
        it = h(`h${deep}` as 'h3', { class: `size-${Math.min(3, level)}` }, words(runs, from));
      } else if (kind === 'li') it = h('div', { class: 'item', style: `--deep: ${level}`, role: 'listitem' }, h('span', { class: 'mark' }, block.mark ?? '•'), h('span', null, words(runs, from)));
      else if (kind === 'pre') it = h('pre', null, words(runs, from));
      else if (kind === 'rule') it = h('div', { class: 'rule', role: 'separator' }, ORNAMENT);
      else if (kind === 'picture') {
        const img = h('img', { alt: block.alt ?? '', draggable: false });
        if (block.src !== undefined) picture(block.src, img);
        it = h('figure', null, img, runs.length ? h('figcaption', null, words(runs, from)) : null);
      } else it = h('p', null, words(runs, from));
      // The first line after a heading, a picture or a gap begins at the edge. All others show that something new begins.
      if (kind === 'p' && !align && (!last || last.kind !== 'p' || (last.quote ?? 0) !== quote || last.align || !last.runs.length)) it.classList.add('first');
      if (kind !== 'li' && runs.some((r) => r.text.includes('\n'))) it.classList.add('verse');
      if (align) it.classList.add(align);
      if (quote) {
        it.classList.add('quote');
        it.style.setProperty('--quote', String(Math.min(3, quote)));
        if ((last?.quote ?? 0) < quote) it.classList.add('begins');
        if ((chapter.blocks[i + 1]?.quote ?? 0) < quote) it.classList.add('ends');
      }
      el.append(it);
    }
    blocks.push(it);
    last = block;
  });
  return { el, pieces, blocks };
}
