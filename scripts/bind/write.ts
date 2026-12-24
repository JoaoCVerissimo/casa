import { strToU8, zipSync } from 'fflate';
import { type Block, LOOK, type Run, textOf } from '../../src/reading/text/blocks.ts';
import type { Text } from '../../src/reading/text/chapters.ts';

/** Writes a book down as an EPUB: small, clean, and the same for all of them, no matter where it came from. */

export interface Imprint {
  /** What nobody else's book is called. */
  id: string;
  title: string;
  author: string;
  translator?: string;
  lang: string;
  /** Where the text is from. */
  source: string;
  /** What there is to say about this copy, one paragraph each. */
  about: string[];
}

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const TAGS: [number, string, string][] = [
  [LOOK.raised, '<sup>', '</sup>'],
  [LOOK.lowered, '<sub>', '</sub>'],
  [LOOK.small, '<span class="small">', '</span>'],
  [LOOK.bold, '<b>', '</b>'],
  [LOOK.italic, '<i>', '</i>'],
  [LOOK.code, '<code>', '</code>'],
];

/** The words of a paragraph. `to` says what a link is called in here. */
function words(runs: readonly Run[], to: (link: string) => string | undefined, pre = false): string {
  return runs.map((run) => {
    let it = escaped(run.text);
    if (!pre) it = it.replace(/\n/g, '<br/>');
    const href = run.to && to(run.to);
    const note = !!run.to?.startsWith('note:');
    for (const [flag, open, close] of [...TAGS].reverse()) if ((run.look ?? 0) & flag && !(note && flag === LOOK.raised)) it = `${open}${it}${close}`;
    if (href) it = note ? `<a epub:type="noteref" role="doc-noteref" href="${href}">${it}</a>` : `<a href="${href}">${it}</a>`;
    return it;
  }).join('');
}

function page(title: string, lang: string, body: string, type = ''): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head><title>${escaped(title)}</title><link rel="stylesheet" href="book.css"/></head>
<body${type && ` epub:type="${type}"`}>
${body}
</body>
</html>
`;
}

/** One chapter after the other. `ids` are the blocks somebody wants to get to. */
function blocks(all: readonly Block[], ids: ReadonlySet<number>, to: (link: string) => string | undefined): string {
  const out: string[] = [];
  let quotes = 0;
  /** The lists that are open: what they are, and which number comes next. */
  const lists: { tag: 'ol' | 'ul'; next: number }[] = [];
  let table = 0;
  const unlist = (left = 0) => {
    while (lists.length > left) out.push(`</li></${lists.pop()!.tag}>`);
  };
  const untable = () => {
    if (table) out.push('</table>');
    table = 0;
  };
  all.forEach((b, i) => {
    const id = ids.has(i) ? ` id="b${i}"` : '';
    const quote = b.quote ?? 0;
    if (b.kind !== 'li' || quote !== quotes) unlist();
    if (b.kind !== 'row' || b.level !== table || quote !== quotes) untable();
    while (quotes < quote) quotes = (out.push('<blockquote>'), quotes + 1);
    while (quotes > quote) quotes = (out.push('</blockquote>'), quotes - 1);
    const align = b.align ? ` class="${b.align}"` : '';
    const text = words(b.runs, to, b.kind === 'pre');
    switch (b.kind) {
      case 'h':
        return void out.push(`<h${b.level ?? 2}${id}>${text}</h${b.level ?? 2}>`);
      case 'rule':
        return void out.push(`<hr${id}/>`);
      case 'pre':
        return void out.push(`<pre${id}>${text}</pre>`);
      case 'picture':
        return;
      case 'row': {
        if (!table) out.push('<table>');
        table = b.level!;
        let from = 0;
        const cells = b.cells!.map((n) => words(b.runs.slice(from, (from += n)), to));
        return void out.push(`<tr${id}>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`);
      }
      case 'li': {
        const deep = b.level ?? 1;
        const number = Number(/^(\d+)\.$/.exec(b.mark ?? '')?.[1] ?? NaN);
        const tag = Number.isNaN(number) ? 'ul' : 'ol';
        // Another kind of list, or one that counts on from somewhere else, is another list.
        if (lists.length >= deep) {
          const { tag: same, next } = lists[deep - 1]!;
          if (same === tag && (tag === 'ul' || next === number)) {
            unlist(deep);
            out.push('</li>');
          } else unlist(deep - 1);
        }
        while (lists.length < deep) {
          out.push(tag === 'ul' ? '<ul>' : `<ol${number === 1 ? '' : ` start="${number}"`}>`);
          lists.push({ tag, next: number });
        }
        lists.at(-1)!.next = number + 1;
        return void out.push(`<li${id}><p>${text}</p>`);
      }
      default:
        out.push(`<p${id}${align}>${text}</p>`);
    }
  });
  unlist();
  untable();
  while (quotes-- > 0) out.push('</blockquote>');
  return out.join('\n');
}

const CSS = `body { hyphens: auto; }
p { margin: 0; text-indent: 1.2em; }
h1, h2, h3, h4, h5, h6 { text-align: center; font-weight: normal; margin: 2em 0 1em; hyphens: none; }
h1 + p, h2 + p, h3 + p, h4 + p, h5 + p, h6 + p, hr + p, li > p, td > p, blockquote > p:first-child { text-indent: 0; }
blockquote { margin: 1em 1.6em; }
hr { width: 25%; margin: 1.5em auto; border: 0; border-top: 1px solid; }
td { padding: 0 1em 0 0; vertical-align: top; }
.center { text-align: center; text-indent: 0; }
.right { text-align: right; text-indent: 0; }
.small { font-variant: small-caps; }
`;

/** All of it as a file. */
export function written(text: Pick<Text, 'chapters' | 'places' | 'start'>, about: Imprint): Uint8Array {
  const { chapters, places, start } = text;
  const file = (c: number) => `c${String(c + 1).padStart(3, '0')}.xhtml`;
  /** The links in it, and which blocks they want to get to. */
  const wanted = chapters.map(() => new Set<number>());
  const to = (link: string): string | undefined => {
    if (/^https?:/.test(link)) return escaped(link);
    const lies = places.get(link.replace(/^(?:note|in):/, ''));
    if (!lies) return;
    wanted[lies[0]]!.add(lies[1]);
    return `${file(lies[0])}#b${lies[1]}`;
  };
  // Once to know who gets a link, and once to write it down.
  for (const c of chapters) blocks(c.blocks, new Set(), to);
  chapters.forEach((c, i) => c.marks.forEach((m) => wanted[i]!.add(m.at)));

  const files: Record<string, string> = {
    'title.xhtml': page(about.title, about.lang, `<h1>${escaped(about.title)}</h1>\n<p class="center">${escaped(about.author)}</p>${about.translator ? `\n<p class="center">${escaped(about.translator)}</p>` : ''}`, 'frontmatter titlepage'),
    'about.xhtml': page('About this copy', 'en', `<h2>About this copy</h2>\n${about.about.map((p) => `<p>${escaped(p)}</p>`).join('\n')}`, 'frontmatter imprint'),
  };
  chapters.forEach((c, i) => (files[file(i)] = page(c.title || c.part || about.title, about.lang, blocks(c.blocks, wanted[i]!, to), i < start ? 'frontmatter' : 'bodymatter')));

  // Chapters that are a part of something are written further in, below it.
  const items: { title: string; href: string; kids: string[] }[] = [{ title: 'About this copy', href: 'about.xhtml', kids: [] }];
  let part = '';
  chapters.forEach((c, i) => {
    if (!c.title) return;
    const kids = c.marks.map((m) => `<li><a href="${file(i)}#b${m.at}">${escaped(m.title)}</a></li>`);
    if (c.part && c.part === part) return void items.at(-1)!.kids.push(`<li><a href="${file(i)}">${escaped(c.title)}</a>${kids.length ? `<ol>${kids.join('')}</ol>` : ''}</li>`);
    part = c.title;
    items.push({ title: c.title, href: file(i), kids });
  });
  files['toc.xhtml'] = page('Contents', about.lang, `<nav epub:type="toc" id="toc"><h2>Contents</h2><ol>
${items.map((it) => `<li><a href="${it.href}">${escaped(it.title)}</a>${it.kids.length ? `<ol>${it.kids.join('\n')}</ol>` : ''}</li>`).join('\n')}
</ol></nav>
<nav epub:type="landmarks" id="landmarks" hidden=""><h2>Landmarks</h2><ol><li><a epub:type="bodymatter" href="${file(start)}">${escaped(about.title)}</a></li></ol></nav>`);
  files['book.css'] = CSS;

  const pages = ['title.xhtml', 'about.xhtml', ...chapters.map((_, i) => file(i))];
  files['content.opf'] = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="${about.lang}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">${escaped(about.id)}</dc:identifier>
<dc:title>${escaped(about.title)}</dc:title>
<dc:creator id="author">${escaped(about.author)}</dc:creator>${about.translator ? `\n<dc:contributor>${escaped(about.translator)}</dc:contributor>` : ''}
<dc:language>${about.lang}</dc:language>
<dc:source>${escaped(about.source)}</dc:source>
<meta property="dcterms:modified">2026-12-24T00:00:00Z</meta>
</metadata>
<manifest>
<item id="toc" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="book.css" media-type="text/css"/>
${pages.map((name) => `<item id="${name.split('.')[0]}" href="${name}" media-type="application/xhtml+xml"/>`).join('\n')}
</manifest>
<spine>
${pages.map((name) => `<itemref idref="${name.split('.')[0]}"/>`).join('\n')}
</spine>
</package>
`;
  // Whoever opens it wants to find this first, and as it is.
  const mtime = new Date(2026, 11, 24);
  return zipSync({
    mimetype: [strToU8('application/epub+zip'), { level: 0, mtime }],
    'META-INF/container.xml': [strToU8('<?xml version="1.0" encoding="utf-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n'), { level: 9, mtime }],
    ...Object.fromEntries(Object.entries(files).map(([name, it]) => [`book/${name}`, [strToU8(it), { level: 9, mtime }] as const])),
  } as Parameters<typeof zipSync>[0]);
}

/** How long it is, in letters. */
export const lettersIn = (text: Pick<Text, 'chapters'>): number => text.chapters.reduce((sum, c) => sum + c.blocks.reduce((n, b) => n + textOf(b).length + 1, 0), 0);
