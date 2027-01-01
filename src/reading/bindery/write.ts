import { strToU8, zipSync } from 'fflate';
import { type Block, LOOK, type Run, textOf } from '../text/blocks.ts';
import type { Text } from '../text/chapters.ts';

/** Writes a book down as an EPUB: small, clean, and the same for all of them, no matter where it came from. */

export interface Imprint {
  /** What nobody else's book is called. */
  id: string;
  title: string;
  author: string;
  translator?: string;
  lang: string;
  /** Where the text is from. */
  source?: string;
  /** What there is to say about this copy, one paragraph each. */
  about?: string[];
  /** When it was made. */
  made?: Date;
}
/** A picture that goes into the book, and which kind it is, like `image/png`. */
export interface Plate {
  type: string;
  data: Uint8Array;
}
/** Everything that is not words. */
export interface Plates {
  /** By what the text calls them. */
  pictures: ReadonlyMap<string, Plate>;
  cover?: Plate;
}

/** What nobody can see, and no reader of XML puts up with. Some PDFs are full of it. */
const NEVER = /[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]|\p{Surrogate}/gu;
const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** When the books of the house were bound. */
const BOUND = new Date(Date.UTC(2026, 11, 24));
const escaped = (text: string) => text.replace(NEVER, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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

function page(title: string, lang: string, body: string, type = '', look: string | undefined | false = ''): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head><title>${escaped(title)}</title><link rel="stylesheet" href="book.css"/></head>
<body${type && ` epub:type="${type}"`}${look ? ` class="${look}"` : ''}>
${body}
</body>
</html>
`;
}

/** One chapter after the other. `ids` are the blocks somebody wants to get to. */
function blocks(all: readonly Block[], ids: ReadonlySet<number>, to: (link: string) => string | undefined, shown: (src: string) => string | undefined = () => undefined): string {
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
      case 'picture': {
        const file = b.src && shown(b.src);
        return file ? void out.push(`<figure${id}><img src="${file}" alt="${escaped(b.alt ?? '')}"/></figure>`) : undefined;
      }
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
const PLATES = `figure { margin: 1em 0; text-align: center; }
figure + p { text-indent: 0; }
img { max-width: 100%; max-height: 100vh; }
.cover, .scan figure { margin: 0; page-break-after: always; break-after: page; }
`;
const ENDS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/avif': 'avif' };

/** All of it as a file. Without any pictures, it is the one thing the house binds for its own shelves. */
export function written(text: Pick<Text, 'chapters' | 'places' | 'start' | 'scanned'>, imprint: Imprint, plates?: Plates): Uint8Array {
  const { chapters, places, start } = text;
  // Files say all kinds of things where their language should be.
  const about = { ...imprint, lang: /^[a-z]{2,3}(?:-[a-z\d]{1,8})*$/i.test(imprint.lang) ? imprint.lang : 'und' };
  const images: { id: string; name: string; plate: Plate }[] = [];
  const names = new Map<string, string>();
  for (const [src, plate] of plates?.pictures ?? []) {
    if (!ENDS[plate.type]) continue;
    const id = `p${String(names.size + 1).padStart(3, '0')}`;
    names.set(src, `${id}.${ENDS[plate.type]}`);
    images.push({ id, name: names.get(src)!, plate });
  }
  const shown = (src: string) => names.get(src);
  const cover = plates?.cover && ENDS[plates.cover.type] ? { id: 'cover', name: `cover.${ENDS[plates.cover.type]}`, plate: plates.cover } : null;
  if (cover) images.unshift(cover);
  const file = (c: number) => `c${String(c + 1).padStart(3, '0')}.xhtml`;
  /** The links in it, and which blocks they want to get to. */
  const wanted = chapters.map(() => new Set<number>());
  const to = (link: string): string | undefined => {
    if (/^(?:https?|mailto):/.test(link)) return escaped(link);
    const lies = places.get(link.replace(/^(?:note|in):/, ''));
    if (!lies) return;
    wanted[lies[0]]!.add(lies[1]);
    return `${file(lies[0])}#b${lies[1]}`;
  };
  // Once to know who gets a link, and once to write it down.
  for (const c of chapters) blocks(c.blocks, new Set(), to);
  chapters.forEach((c, i) => c.marks.forEach((m) => wanted[i]!.add(m.at)));

  // Many books bring a page with their name on it. They do not need another one.
  const first = chapters[0]?.blocks ?? [];
  const named = !!plates && (!!text.scanned || (first.length < 12 && first.some((b) => bare(textOf(b)) === bare(about.title))));
  const files: Record<string, string> = {
    ...(cover && { 'front.xhtml': page(about.title, about.lang, `<figure class="cover"><img src="${cover.name}" alt=""/></figure>`, 'frontmatter cover') }),
    ...(!named && { 'title.xhtml': page(about.title, about.lang, `<h1>${escaped(about.title)}</h1>${about.author || !plates ? `\n<p class="center">${escaped(about.author)}</p>` : ''}${about.translator ? `\n<p class="center">${escaped(about.translator)}</p>` : ''}`, 'frontmatter titlepage') }),
    ...(about.about && { 'about.xhtml': page('About this copy', 'en', `<h2>About this copy</h2>\n${about.about.map((p) => `<p>${escaped(p)}</p>`).join('\n')}`, 'frontmatter imprint') }),
  };
  const pages = [...Object.keys(files), ...chapters.map((_, i) => file(i))];
  chapters.forEach((c, i) => (files[file(i)] = page(c.title || c.part || about.title, about.lang, blocks(c.blocks, wanted[i]!, to, shown), i < start ? 'frontmatter' : 'bodymatter', text.scanned && 'scan')));

  // Chapters that are a part of something are written further in, below it.
  const items: Entry[] = about.about ? [{ title: 'About this copy', href: 'about.xhtml', kids: [] }] : [];
  let part = '';
  chapters.forEach((c, i) => {
    if (!c.title) return;
    const it = { title: c.title, href: file(i), kids: c.marks.map((m): Entry => ({ title: m.title, href: `${file(i)}#b${m.at}`, kids: [] })) };
    if (c.part && c.part === part) return void items.at(-1)!.kids.push(it);
    part = c.title;
    items.push(it);
  });
  if (!items.length) items.push({ title: about.title, href: file(0), kids: [] });
  const line = ({ title, href, kids }: Entry, between = '\n'): string => `<li><a href="${href}">${escaped(title)}</a>${kids.length ? `<ol>${kids.map((kid) => line(kid, '')).join(between)}</ol>` : ''}</li>`;
  files['toc.xhtml'] = page('Contents', about.lang, `<nav epub:type="toc" id="toc"><h2>Contents</h2><ol>
${items.map((it) => line(it)).join('\n')}
</ol></nav>
<nav epub:type="landmarks" id="landmarks" hidden=""><h2>Landmarks</h2><ol><li><a epub:type="bodymatter" href="${file(start)}">${escaped(about.title)}</a></li></ol></nav>`);
  files['book.css'] = plates ? CSS + PLATES : CSS;
  // Readers from before 2011 only know this kind.
  if (plates) files['toc.ncx'] = old(items, about);

  files['content.opf'] = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id" xml:lang="${about.lang}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">${escaped(about.id)}</dc:identifier>
<dc:title>${escaped(about.title)}</dc:title>${about.author ? `\n<dc:creator id="author">${escaped(about.author)}</dc:creator>` : ''}${about.translator ? `\n<dc:contributor>${escaped(about.translator)}</dc:contributor>` : ''}
<dc:language>${about.lang}</dc:language>${about.source ? `\n<dc:source>${escaped(about.source)}</dc:source>` : ''}
<meta property="dcterms:modified">${(about.made ?? BOUND).toISOString().slice(0, 19)}Z</meta>${cover ? '\n<meta name="cover" content="cover"/>' : ''}
</metadata>
<manifest>
<item id="toc" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="book.css" media-type="text/css"/>${plates ? '\n<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>' : ''}
${[...pages.map((name) => `<item id="${name.split('.')[0]}" href="${name}" media-type="application/xhtml+xml"/>`), ...images.map(({ id, name, plate }) => `<item id="${id}" href="${name}" media-type="${plate.type}"${id === 'cover' ? ' properties="cover-image"' : ''}/>`)].join('\n')}
</manifest>
<spine${plates ? ' toc="ncx"' : ''}>
${pages.map((name) => `<itemref idref="${name.split('.')[0]}"/>`).join('\n')}
</spine>
</package>
`;
  // Whoever opens it wants to find this first, and as it is.
  const mtime = about.made ?? new Date(2026, 11, 24);
  return zipSync({
    mimetype: [strToU8('application/epub+zip'), { level: 0, mtime }],
    'META-INF/container.xml': [strToU8('<?xml version="1.0" encoding="utf-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n'), { level: 9, mtime }],
    ...Object.fromEntries(Object.entries(files).map(([name, it]) => [`book/${name}`, [strToU8(it), { level: 9, mtime }] as const])),
    // Pictures are packed already.
    ...Object.fromEntries(images.map(({ name, plate }) => [`book/${name}`, [plate.data, { level: 0, mtime }] as const])),
  } as Parameters<typeof zipSync>[0]);
}

/** One line in a table of contents, and the ones below it. */
interface Entry {
  title: string;
  href: string;
  kids: Entry[];
}
function old(items: readonly Entry[], { id, title, lang }: Imprint): string {
  let n = 0;
  const point = ({ title, href, kids }: Entry): string => `<navPoint id="n${++n}" playOrder="${n}"><navLabel><text>${escaped(title)}</text></navLabel><content src="${href}"/>${kids.map(point).join('')}</navPoint>`;
  return `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1" xml:lang="${lang}"><head><meta name="dtb:uid" content="${escaped(id)}"/></head>
<docTitle><text>${escaped(title)}</text></docTitle>
<navMap>${items.map(point).join('\n')}</navMap></ncx>
`;
}

/** How long it is, in letters. */
export const lettersIn = (text: Pick<Text, 'chapters'>): number => text.chapters.reduce((sum, c) => sum + c.blocks.reduce((n, b) => n + textOf(b).length + 1, 0), 0);
