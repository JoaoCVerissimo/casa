import { chapters, links, projects, reading, writing } from '../../data/profile';
import { candles } from '../../lib/market';

/** The whole spectrum, violet to pink, the way a shelf of edition suhrkamp runs. */
const SPECTRUM = [
  '#5a3a8f', '#4349a5', '#2c66b4', '#1b88bd', '#159a9c', '#2f9e62', '#78ad3c', '#c4bd2f',
  '#f1c425', '#f5a01d', '#ef7625', '#e04c30', '#cd2b47', '#c42a74',
].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));

/** A colour from the spectrum, 0 to 1. */
export function shade(t: number): string {
  const at = Math.min(0.9999, Math.max(0, t)) * (SPECTRUM.length - 1);
  const i = Math.floor(at);
  const mix = SPECTRUM[i]!.map((c, k) => Math.round(c + (SPECTRUM[i + 1]![k]! - c) * (at - i)));
  return `#${mix.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** White, unless the colour is too light for it. In the shade of a shelf, black disappears first. */
export function ink(colour: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(colour.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (light + 0.05) < 3.2 ? '#14110f' : '#ffffff';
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
  colour: string;
  ink: string;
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

const drafts: Omit<Volume, 'colour' | 'ink'>[] = [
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
  .map((v, i, list) => {
    const colour = shade(i / (list.length - 1));
    return { ...v, colour, ink: ink(colour) };
  });

/** João's own reading. The row only exists once there is something true to put on it. */
export const books = reading.map((b) => ({ ...b, height: Math.round(340 + wobble(b.title, 60)) }));
