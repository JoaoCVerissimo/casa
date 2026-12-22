import { chapters, projects, type Project } from '../../data/profile';
import { header, type Block } from '../../lib/chain';
import { miner } from '../../lib/miner';
import { sha256d } from '../../lib/sha256';

/** Zero bits a hash must start with. Sixteen is four zeros, or about 65,000 tries. */
export const BITS = 16;
/** Bitcoin's first block had it at 32. A visitor's own block gets something in between. */
export const GUEST_BITS = 20;

export interface Page {
  id: string;
  title: string;
  by: string;
  story: string;
  facts: string[];
  /** Only on the side projects block, where the facts are the projects. */
  works?: Project[];
  year: string;
  /** How long it took, which is how thick the block is. */
  months: number;
  time: number;
}

const month = (ym: string) => {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  return y * 12 + m - 1;
};
const unix = (ym: string) => Date.parse(`${ym}-01T00:00:00Z`) / 1000;

const fromChapters: Page[] = chapters.map((c) => ({
  id: c.id,
  title: c.title,
  by: `${c.role}, ${c.org}. ${c.when}.`,
  story: c.story,
  facts: c.facts,
  year: c.from.slice(0, 4),
  months: c.to ? month(c.to) - month(c.from) + 1 : 2,
  time: unix(c.from),
}));

const newest = projects.reduce((a, p) => (p.since > a ? p.since : a), '');
const oldest = projects.reduce((a, p) => (p.since < a ? p.since : a), '9999');

const afterHours: Page = {
  id: 'bench',
  title: 'After hours',
  by: 'Side projects, on my own time. Mostly 2026.',
  story:
    'What I build when nobody asked. Most of it is about money, learning, or making the computer quieter.',
  facts: projects.map((p) => `${p.name} ${p.line}`),
  works: projects,
  year: newest.slice(0, 4),
  months: month(newest) - month(oldest) + 1,
  time: unix(newest),
};

export const pages: Page[] = [...fromChapters, afterHours].sort((a, b) => a.time - b.time);

/** Everything written on a block goes into its hash, line by line. */
export const lines = (p: Page): string[] => [p.title, p.by, p.story, ...p.facts];

export const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim();

export const unsealed = (): Block[] =>
  pages.map((p, height) => ({
    height,
    time: p.time,
    prev: new Uint8Array(32),
    txs: lines(p),
    nonce: 0,
  }));

/** Mines the lot in one go. The page does the same thing slowly, in front of you. */
export function sealAll(): { blocks: Block[]; hashes: Uint8Array[] } {
  const blocks = unsealed();
  const hashes: Uint8Array[] = [];
  for (const block of blocks) {
    block.prev = hashes.at(-1) ?? block.prev;
    block.nonce = miner(header(block, BITS), BITS).run(0, 2 ** 32);
    hashes.push(sha256d(header(block, BITS)));
  }
  return { blocks, hashes };
}

/** Block thickness in stage units. */
export const thickness = (p: Page): number => 120 + p.months * 6;

export const count = new Intl.NumberFormat('en-GB');
