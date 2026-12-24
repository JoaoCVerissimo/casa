import { chapters, links, projects, reading, writing } from '../../data/profile';
import { candles } from '../../lib/market';

/** Leather in the order of the rainbow, from ink blue to wine. The lamps in here make it look warmer and stronger than it is. */
const LEATHER = [
  '#2b3650', '#29455a', '#2a4f51', '#2f4f3c', '#465133', '#5f5631', '#725630', '#7a4a2d', '#783b28', '#722f25', '#6b2924', '#5f2523',
].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
/** What is printed on it: gold leaf. */
export const GOLD = '#f2d798';

/** The leather for something that far along the way, from 0 to 1. */
export function shade(t: number): string {
  const at = Math.min(0.9999, Math.max(0, t)) * (LEATHER.length - 1);
  const i = Math.floor(at);
  const mix = LEATHER[i]!.map((c, k) => Math.round(c + (LEATHER[i + 1]![k]! - c) * (at - i)));
  return `#${mix.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export interface Volume {
  id: string;
  title: string;
  /** What fits on the spine. */
  spine: string;
  subject: Subject;
  /** YYYY-MM, first and last. */
  from: string;
  to: string;
  by: string;
  text: string;
  facts: string[];
  figure: { value: string; unit: string };
  link?: { href: string; label: string };
  width: number;
  height: number;
  /** Its leather. */
  colour: string;
}

export const SUBJECTS = ['The path', 'Writing', 'Money', 'AI', 'Systems', 'Learning', 'Tools'] as const;
export type Subject = (typeof SUBJECTS)[number];
const SHELVED: Record<string, Subject> = { money: 'Money', ai: 'AI', systems: 'Systems', learning: 'Learning', tools: 'Tools' };

/** Books are never quite the same height. The same title always comes out the same. */
function wobble(id: string, range: number): number {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return (h % range) - range / 2;
}

const newest = candles[candles.length - 1]!.month;
/** In months. At least one, also for a job that starts after the last time `pnpm refresh` was run. */
const span = (from: string, to: string) => {
  const n = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5));
  return Math.max(1, n(to) - n(from) + 1);
};

const drafts: Omit<Volume, 'colour'>[] = [
  ...chapters.map((c) => {
    const to = c.to ?? newest;
    const months = span(c.from, to);
    const paper = c.id === 'paper';
    return {
      id: c.id,
      title: c.title,
      spine: c.title,
      subject: paper ? ('Writing' as const) : ('The path' as const),
      from: c.from,
      to,
      by: `${c.role}, ${c.org}. ${c.when}.`,
      text: c.story,
      facts: c.facts,
      figure: paper ? { value: '30+', unit: 'citations' } : { value: String(months), unit: months === 1 ? 'month' : 'months' },
      ...(paper && { link: { href: links.paper, label: 'Read the paper' } }),
      width: Math.round(paper ? 42 : 46 + months * 1.25),
      height: Math.round((paper ? 372 : 404) + wobble(c.id, 26)),
    };
  }),
  ...writing.map((w) => ({
    id: w.id,
    title: w.title,
    spine: w.short,
    subject: 'Writing' as const,
    from: w.since,
    to: w.since,
    by: `Article for ${w.where}. ${w.when}.`,
    text: w.line,
    facts: [],
    figure: { value: String(w.figure.value), unit: w.figure.unit },
    link: { href: w.url, label: 'Read the article' },
    width: 38,
    height: 300,
  })),
  ...projects.map((p) => ({
    id: p.id,
    title: p.name,
    spine: p.name,
    subject: SHELVED[p.kind]!,
    from: p.since,
    to: p.since,
    by: `Side project in ${p.language}. ${new Date(`${p.since}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}.`,
    text: p.line,
    facts: [],
    figure: { value: String(p.figure.value), unit: p.figure.unit },
    link: { href: p.url, label: 'See it on GitHub' },
    width: 46 + (Math.abs(wobble(p.name, 9)) | 0) * 2,
    height: Math.round(338 + wobble(p.id, 46)),
  })),
];

export const volumes: Volume[] = drafts
  .sort((a, b) => a.from.localeCompare(b.from))
  .map((v, i, list) => ({ ...v, colour: shade(i / (list.length - 1)) }));

/** João's own reading. The row only exists once there is something true to put on it. */
export const books = reading.map((b) => ({ ...b, height: Math.round(340 + wobble(b.title, 60)) }));
