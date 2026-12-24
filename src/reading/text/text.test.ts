import { describe, expect, it } from 'vitest';
import { blocksOf, LOOK, resolved, textOf } from './blocks';
import { blockAt, chaptered, headings, lettersOf, offsets } from './chapters';
import { languageOf } from './language';
import { every, markup, spelt, tidy, wordsOf } from './markup';
import { broken, page, paragraphs, plain, starred } from './plain';
import { breaths, ends, lineAt, linesOf, roman } from './sentences';
import { sheetOf, styleOf } from './styles';

const made = (html: string, css = '') => blocksOf(markup(html), 'a/b.xhtml', sheetOf(css));
const cut = (text: string) => {
  let from = 0;
  return [...ends(text), text.length].map((to) => text.slice(from, (from = to)).trim()).filter(Boolean);
};

describe('reading HTML without a browser', () => {
  it('knows what is inside of what', () => {
    const root = markup('<!DOCTYPE html [<!ENTITY x "y>">]><html><body class="a b"><p>One <i>two</i></p><!-- <p>no</p> --><p>Three</body></html>');
    expect([...every(root, 'p')].map(wordsOf)).toEqual(['One two', 'Three']);
    expect([...every(root, 'body')][0]!.attrs.class).toBe('a b');
  });

  it('forgives whoever forgot to close something', () => {
    const root = markup('<ul><li>one<li>two<ul><li>inside</ul><li>three</ul><p>a<p>b<table><tr><td>1<td>2<tr><td>3</table>');
    expect([...every(root, 'li')].map((el) => tidy(el.kids.filter((k) => typeof k === 'string').join('')))).toEqual(['one', 'two', 'inside', 'three']);
    expect([...every(root, 'tr')].map((el) => el.kids.length)).toEqual([2, 1]);
    expect([...every(root, 'p')].map(wordsOf)).toEqual(['a', 'b']);
  });

  it('takes signs for what they are', () => {
    expect(wordsOf(markup('3 < 4 and 5 > 4 &amp; so on, AT&T, caf&eacute;, &#8220;x&#x201d; <a title="1 > 0">y</a>'))).toBe('3 < 4 and 5 > 4 & so on, AT&T, café, “x” y');
    expect(spelt('&nosuchname; &mdash; &#0; &#xD800;')).toBe('&nosuchname; —  ');
  });

  it('never gives out what is only for machines', () => {
    expect(wordsOf(markup('a<script>if (a < b) alert("</p>")</script>b<style>p { color: red }</style>c'))).toBe('abc');
  });
});

describe('paragraphs', () => {
  it('keeps the words and how they look', () => {
    const { blocks } = made('<h2>One</h2>\n<p>  Some   <em>words</em>,\n and <b><i>more</i></b>. </p>');
    expect(blocks).toEqual([
      { kind: 'h', level: 2, runs: [{ text: 'One' }] },
      { kind: 'p', runs: [{ text: 'Some ' }, { text: 'words', look: LOOK.italic }, { text: ', and ' }, { text: 'more', look: LOOK.italic | LOOK.bold }, { text: '.' }] },
    ]);
  });

  it('listens to the style sheet, as many shops write one instead of tags', () => {
    const css = '.c1 { font-style: italic } p.big { text-align: center; font-weight: 700 } .no { display: none } @media print { .c1 { font-style: normal } } /* .c1 { font-style: normal } */ .sc { font-variant: small-caps; }';
    const { blocks } = made('<p class="big">Title</p><p>a <span class="c1">b</span> <span class="no">secret</span><span class="sc">Caps</span></p>', css);
    expect(blocks[0]).toEqual({ kind: 'p', align: 'center', runs: [{ text: 'Title', look: LOOK.bold }] });
    expect(blocks[1]!.runs).toEqual([{ text: 'a ' }, { text: 'b', look: LOOK.italic }, { text: ' ' }, { text: 'Caps', look: LOOK.small }]);
    expect(styleOf({ name: 'i', attrs: { style: 'font-style: normal' }, kids: [] }, sheetOf(''))).toEqual({ italic: false });
  });

  it('puts poems, lists, tables and pictures where they belong', () => {
    const { blocks } = made('<blockquote><p><span>Tyger Tyger,</span><br/>\n<span>burning bright</span></p></blockquote><ol start="3"><li><p>c</p></li><li>d<ul><li>deep</li></ul></li></ol><table><tr><th>Year</th><td><p>1929</p></td></tr></table><p><img src="../i/x%20y.png" alt="A chart"/></p><hr/><hr/>');
    expect(blocks.map((b) => [b.kind, textOf(b), b.level, b.mark, b.quote])).toEqual([
      ['p', 'Tyger Tyger,\nburning bright', undefined, undefined, 1],
      ['li', 'c', 1, '3.', undefined],
      ['li', 'd', 1, '4.', undefined],
      ['li', 'deep', 2, '•', undefined],
      ['row', 'Year1929', 1, undefined, undefined],
      ['picture', '', undefined, undefined, undefined],
      ['rule', '', undefined, undefined, undefined],
    ]);
    expect(blocks[4]!.cells).toEqual([1, 1]);
    expect(blocks[5]).toMatchObject({ src: 'i/x y.png', alt: 'A chart' });
  });

  it('gives something in a list its number, even if it begins with a poem', () => {
    const { blocks } = made('<ol><li><blockquote><p>One line</p></blockquote><p>and more</p></li><li></li><li><p>last</p></li></ol><p>after</p>');
    expect(blocks.map((b) => [b.kind, textOf(b), b.mark, b.quote])).toEqual([['li', 'One line', '1.', 1], ['p', 'and more', undefined, undefined], ['li', 'last', '3.', undefined], ['p', 'after', undefined, undefined]]);
  });

  it('knows a note from a link', () => {
    const { blocks, places } = made('<p id="top">He said so.<a href="notes.xhtml#n1">1</a> See <a href="#top">above</a>, or <a href="https://example.com">there</a>, not <a href="javascript:alert(1)">here</a>.</p><p id="n2">Two</p>');
    expect(blocks[0]!.runs.map((r) => [r.text, r.to, r.look])).toEqual([
      ['He said so.', undefined, undefined], ['1', 'note:a/notes.xhtml#n1', LOOK.raised | LOOK.mute], [' See ', undefined, undefined], ['above', 'in:a/b.xhtml#top', undefined], [', or ', undefined, undefined],
      ['there', 'https://example.com', undefined], [', not here.', undefined, undefined],
    ]);
    expect([...places]).toEqual([['a/b.xhtml', 0], ['a/b.xhtml#top', 0], ['a/b.xhtml#n2', 1]]);
  });

  it('finds files the way books point to them', () => {
    expect(resolved('OEBPS/text/one.html', '../images/a.png')).toBe('OEBPS/images/a.png');
    expect(resolved('OEBPS/text/one.html', '#here')).toBe('OEBPS/text/one.html#here');
    expect(resolved('content.opf', 'text/100%.html')).toBe('text/100%.html');
  });
});

describe('chapters', () => {
  const p = (text: string) => ({ kind: 'p' as const, runs: [{ text }] });
  const h = (text: string, level = 1) => ({ kind: 'h' as const, level, runs: [{ text }] });

  it('follow the table of contents', () => {
    const blocks = [p('Title'), p('One'), p('a'), p('Two'), p('b'), p('c')];
    const places = new Map([['x', 4]]);
    const it = chaptered({ blocks, places }, [{ title: 'Two', at: 3, level: 1 }, { title: ' One ', at: 1, level: 1 }, { title: 'inside', at: 5, level: 2 }], 1);
    expect(it.chapters.map((c) => [c.title, c.blocks.length, c.marks])).toEqual([['', 1, []], ['One', 2, []], ['Two', 3, [{ title: 'inside', at: 2, level: 2 }]]]);
    expect(it.start).toBe(1);
    expect(it.places.get('x')).toEqual([2, 1]);
  });

  it('are the headings, if there is no such table', () => {
    expect(headings([h('A Book'), h('Chapter 1', 2), h('The Beginning', 2), p('a'), h('Chapter 2', 2), p('b')])).toEqual([
      { title: 'Chapter 1: The Beginning', at: 1, level: 1 },
      { title: 'Chapter 2', at: 4, level: 1 },
    ]);
  });

  it('get cut if they are far too long, and nothing goes missing', () => {
    const blocks = Array.from({ length: 300 }, (_, i) => p(`${i} `.padEnd(999, 'x')));
    const { chapters } = chaptered({ blocks, places: new Map() }, [{ title: 'All of it', at: 0, level: 1 }]);
    expect(chapters.length).toBeGreaterThan(5);
    expect(chapters.map((c) => c.title || c.part)).toEqual(chapters.map(() => 'All of it'));
    expect(chapters.map(lettersOf).join('')).toBe(blocks.map((b) => `${textOf(b)}\n`).join(''));
  });

  it('know which paragraph a letter is in', () => {
    const starts = offsets({ blocks: [p('abc'), p('de'), p('')] });
    expect(starts).toEqual([0, 4, 7, 8]);
    expect([0, 3, 4, 6, 7, 99].map((n) => blockAt(starts, n))).toEqual([0, 0, 1, 1, 2, 2]);
  });
});

describe('plain text', () => {
  it('puts lines back together that were only cut for a narrow screen', () => {
    const blocks = paragraphs('CHAPTER I\n\nIt was a dark and stor-\nmy night; the rain fell in\ntorrents.\n\n* * *\n\nThe _end_ is\nnear.\n\nCHAPTER II\n\nMore.');
    expect(blocks.map((b) => [b.kind, textOf(b)])).toEqual([['h', 'CHAPTER I'], ['p', 'It was a dark and stormy night; the rain fell in torrents.'], ['rule', ''], ['p', 'The end is near.'], ['h', 'CHAPTER II'], ['p', 'More.']]);
    expect(blocks[3]!.runs[1]).toEqual({ text: 'end', look: LOOK.italic });
    expect(broken(['well-', 'Known', 'twenty-', 'one'])).toBe('well- Known twentyone');
  });

  it('takes every line for a paragraph if there are no empty ones', () => {
    expect(paragraphs('One thing.\nAnother thing.\nA third thing.').map(textOf)).toEqual(['One thing.', 'Another thing.', 'A third thing.']);
  });

  it('leaves out the small print around it', () => {
    const it = plain('Title: A Book\nAuthor: Somebody\n\n*** START OF THE PROJECT GUTENBERG EBOOK A BOOK ***\n\nCHAPTER I\n\nWords.\n\nCHAPTER II\n\nMore.\n\n*** END OF THE PROJECT GUTENBERG EBOOK A BOOK ***\n\nLicence.', 'file');
    expect([it.title, it.author, it.chapters.map((c) => c.title)]).toEqual(['A Book', 'Somebody', ['CHAPTER I', 'CHAPTER II']]);
    expect(it.chapters.map(lettersOf).join('')).not.toMatch(/Licence|GUTENBERG/);
  });

  it('only believes in stars that come in pairs', () => {
    expect(starred('2 * 3 * 4 and snake_case_name')).toEqual([{ text: '2 * 3 * 4 and snake_case_name' }]);
    expect(starred('a **b** c')).toEqual([{ text: 'a ' }, { text: 'b', look: LOOK.bold }, { text: ' c' }]);
  });

  it('can also be a page somebody has saved', () => {
    const it = page('<html lang="pt"><head><title>Uma página</title><style>.x{font-style:italic}</style></head><body><nav>Menu</nav><h1>Um</h1><p>a <span class="x">b</span></p><h1>Dois</h1><p>c</p></body></html>', 'file');
    expect([it.title, it.lang, it.chapters.map((c) => c.title), it.chapters[0]!.blocks[1]!.runs[1]!.look]).toEqual(['Uma página', 'pt', ['Um', 'Dois'], LOOK.italic]);
  });

  it('gives its language away', () => {
    expect(languageOf('Tínhamos acabado de jantar. Defronte de mim o meu amigo, o banqueiro, grande comerciante, fumava como quem não pensa. A conversa, que fora amortecendo, jazia morta entre nós.')).toBe('pt');
    expect(languageOf('Marley was dead, to begin with. There is no doubt whatever about that. The register of his burial was signed by the clergyman, the clerk, the undertaker.')).toBe('en');
    expect(languageOf('Eins zwei')).toBe('');
  });
});

describe('sentences', () => {
  it('end where somebody would take a breath', () => {
    expect(cut('Mr. Scrooge met J. P. Morgan at No. 5. “Bah!” said Scrooge. “Humbug!” He left at 5.30 p.m. and nobody… nobody cared. What? Yes!')).toEqual([
      'Mr. Scrooge met J. P. Morgan at No. 5.', '“Bah!” said Scrooge.', '“Humbug!”', 'He left at 5.30 p.m. and nobody… nobody cared.', 'What?', 'Yes!',
    ]);
    expect(cut('Essa é boa! V. anarquista! Em que é que V. é anarquista?... Só se V. dá à palavra qualquer sentido.')).toEqual(['Essa é boa!', 'V. anarquista!', 'Em que é que V. é anarquista?...', 'Só se V. dá à palavra qualquer sentido.']);
    expect(cut('I said no. So did I. The U.S. dollar fell. It was etc. etc. and so on.')).toEqual(['I said no.', 'So did I.', 'The U.S. dollar fell.', 'It was etc. etc. and so on.']);
  });

  it('are written the way they are said', () => {
    const say = (html: string) => linesOf({ blocks: made(html).blocks }).map((l) => l.say);
    expect(say('<h2>Stave II</h2><p>Don’t say “’Change”—not now.<a href="#n">12</a> It was o’clock\u2060—he said—</p>')).toEqual(['Stave 2', "Don't say Change, not now.", "It was o'clock, he said"]);
    expect(say('<h2>THE SOUTH-SEA BUBBLE</h2><p>MARLEY was dead in the USA under Louis XIV. I am.</p>')).toEqual(['The South-Sea Bubble', 'Marley was dead in the USA under Louis 14.', 'I am.']);
    expect(say('<p>— Fui, não: fui e sou.</p><p>***</p><p>Price [12] rose.</p>')).toEqual(['Fui, não: fui e sou.', 'Price rose.']);
    expect(say('<table><tr><td>May</td><td>100</td></tr></table>')).toEqual(['May', '100']);
  });

  it('know where every letter came from', () => {
    const blocks = made('<h2>XIV</h2><p>One—“two” three. Four.</p>').blocks;
    const text = lettersOf({ blocks });
    const lines = linesOf({ blocks });
    expect(lines.map((l) => text.slice(l.from, l.to))).toEqual(['XIV', 'One—“two” three.', 'Four.']);
    for (const l of lines) expect(l.at).toHaveLength(l.say.length);
    const { say, at } = lines[1]!;
    expect(text.slice(at[say.indexOf('two')]!, at[say.indexOf('two')]! + 3)).toBe('two');
    expect(text.slice(at[say.indexOf('three')]!, at[say.indexOf('three')]! + 5)).toBe('three');
    expect([0, 3, 4, 19, 21, 99].map((n) => lineAt(lines, n))).toEqual([0, 1, 1, 1, 2, 2]);
  });

  it('rest after a paragraph, longer after a heading, and not in between', () => {
    const lines = linesOf({ blocks: made('<h2>A</h2><p>One. Two.</p>').blocks });
    expect(lines.map((l) => l.rest > 0)).toEqual([true, false, true]);
    expect(lines[0]!.rest).toBeGreaterThan(lines[2]!.rest);
  });

  it('get cut if nobody could say them in one breath', () => {
    const long = `${'He went on and on about it, '.repeat(12)}; and then he stopped.`;
    const cuts = breaths(long, 0, long.length, 120);
    let from = 0;
    for (const to of [...cuts, long.length]) {
      expect(to - from).toBeLessThanOrEqual(120);
      expect(long[to - 1]).toMatch(/[ .]/);
      from = to;
    }
    expect(breaths('x'.repeat(50), 0, 50, 20)).toEqual([20, 40]);
  });

  it('can count like a Roman', () => {
    expect(['i', 'IV', 'XIX', 'MCMXXIX', 'IIII', 'mild', ''].map(roman)).toEqual([1, 4, 19, 1929, null, null, null]);
  });
});

it('calls a text what its first line says, if that is the only one of its size', () => {
  const one = plain('# A small book\n\n## One\n\nIt was late.\n\n## Two\n\nIt was over.', 'small');
  expect(one.title).toBe('A small book');
  // Here the large lines are chapters.
  expect(plain('# One\n\nIt was late.\n\n# Two\n\nIt was over.', 'small').title).toBe('small');
});
