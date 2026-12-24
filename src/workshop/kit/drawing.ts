import type { Row } from './notes';

/** Programs for drawing leave their own things in a file, under names of their own. */
const THEIRS = /inkscape|sodipodi|adobe|illustrator|sketch|figma|serif|coreldraw|purl\.org|creativecommons|w3\.org\/1999\/02\/22-rdf/i;
const parse = (text: string) => new DOMParser().parseFromString(text, 'image/svg+xml');
const walk = (doc: Document) => {
  const comments: Comment[] = [];
  for (const it = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT); it.nextNode(); ) comments.push(it.currentNode as Comment);
  return { comments, all: [...doc.querySelectorAll('*')] };
};

/** What a drawing says about itself. It is written in words, so it often says more than people think. */
export function aboutDrawing(text: string): Row[] {
  const doc = parse(text);
  const { comments, all } = walk(doc);
  const root = doc.documentElement;
  const say = (names: string, notes = false) => [...new Set(all.filter((e) => names.split(' ').includes(e.localName) && !!e.closest('metadata') === notes).map((e) => e.textContent!.replace(/\s+/g, ' ').trim()).filter(Boolean))].join(', ');
  const paths = all.flatMap((e) => [...e.attributes].filter((a) => /docname|export-filename|absref|docbase/i.test(a.name)).map((a) => a.value));
  const out = all.flatMap((e) => [...e.attributes].filter((a) => /href$/i.test(a.name) && /^(https?:)?\/\//i.test(a.value)).map((a) => a.value));
  const maker = [...root.attributes].find((a) => /inkscape:version|sketch:version/i.test(a.name));
  const rows: (Row | false)[] = [
    { name: 'Title', value: say('title') },
    { name: 'Description', value: say('desc') },
    { name: 'Made by', value: say('creator publisher', true) },
    { name: 'Rights', value: say('rights license', true) },
    { name: 'Date', value: say('date', true) },
    !!maker && { name: 'Program', value: `${maker.name.split(':')[0]!.replace(/^./, (c) => c.toUpperCase())} ${maker.value}` },
    { name: 'Names of files', value: [...new Set(paths)].join(', '), why: 'They may show what the folders on somebody’s computer are called' },
    { name: 'Comments', value: comments.map((c) => c.data.trim()).filter(Boolean).join(' · ').slice(0, 600) },
    { name: 'Written in it', value: say('text').slice(0, 600) },
    { name: 'Sends for', value: [...new Set(out)].join(', '), why: 'Whoever opens the drawing may be noticed there' },
    all.some((e) => e.localName === 'script' || [...e.attributes].some((a) => /^on/i.test(a.name))) && { name: 'A program', value: 'There is one in it. Browsers do not run it as long as the drawing is only a picture' },
  ];
  return rows.filter((r): r is Row => !!r && !!r.value);
}

/** The same drawing without what the programs wrote for themselves. */
export function cleanDrawing(text: string): string {
  const doc = parse(text);
  const { comments, all } = walk(doc);
  const theirs = (n: { namespaceURI: string | null }) => THEIRS.test(n.namespaceURI ?? '');
  for (const c of comments) c.remove();
  for (const e of all) {
    if (e.localName === 'metadata' || e.localName === 'desc' || theirs(e)) e.remove();
    else for (const a of [...e.attributes]) if (theirs(a) || (a.prefix === 'xmlns' && THEIRS.test(a.value))) e.removeAttributeNode(a);
  }
  return new XMLSerializer().serializeToString(doc);
}
