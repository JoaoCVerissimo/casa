/** The five candidates, while we are still choosing. Delete this once one of them wins. */
export interface Version {
  slug: string;
  name: string;
  idea: string;
  /** Pieces that could be lifted into a mix. */
  parts: { id: string; label: string }[];
  /** How many pictures of it there are in `public/stills`. */
  stills: number;
  ground: string;
  ink: string;
}

export const versions: Version[] = [
  {
    slug: 'pop-up',
    name: 'Pop-up',
    idea: 'A paper pop-up book. Each chapter of the path unfolds as you turn the page.',
    parts: [
      { id: 'book', label: 'The 3D pop-up book' },
      { id: 'scenes', label: 'The paper scenes, from Samora Correia to the bridge' },
      { id: 'moods', label: 'A colour and a light for every chapter' },
    ],
    stills: 7,
    ground: '#8fcbe0',
    ink: '#1d1a2b',
  },
  {
    slug: 'proof-of-work',
    name: 'Proof of Work',
    idea: 'The CV as a real hash chain. Change one word and every later block breaks.',
    parts: [
      { id: 'chain', label: 'The tower of blocks, mined live as you scroll' },
      { id: 'tamper', label: 'Editing the CV and watching it break' },
      { id: 'stamp', label: 'Visitors mining a block to say hello' },
    ],
    stills: 4,
    ground: '#ff8a1e',
    ink: '#190d04',
  },
  {
    slug: 'bearer',
    name: 'Bearer',
    idea: 'An engraved share certificate. Clip the coupons, tilt it, put it under UV.',
    parts: [
      { id: 'rosette', label: 'The rosette engraved from real GitHub activity' },
      { id: 'coupons', label: 'Career as coupons you clip' },
      { id: 'uv', label: 'The UV lamp and what it hides' },
      { id: 'notes', label: 'Projects as banknotes' },
    ],
    stills: 4,
    ground: '#dcebe4',
    ink: '#10302c',
  },
  {
    slug: 'shelf',
    name: 'The Shelf',
    idea: 'A bookshelf whose spines draw a price chart. New work becomes a new volume.',
    parts: [
      { id: 'chart', label: 'The shelf that is also a chart' },
      { id: 'volumes', label: 'Pulling a volume out to read it' },
      { id: 'sort', label: 'Re-sorting the shelf' },
    ],
    stills: 4,
    ground: '#ffffff',
    ink: '#14110f',
  },
  {
    slug: 'teletext',
    name: 'Teletext',
    idea: 'A whole teletext channel, remote included. Share prices used to live here.',
    parts: [
      { id: 'tv', label: 'The tube television, lace and all' },
      { id: 'remote', label: 'The remote and the page numbers' },
      { id: 'prices', label: 'The share price pages' },
      { id: 'quiz', label: 'The quiz' },
    ],
    stills: 5,
    ground: '#1c1a2e',
    ink: '#ffffff',
  },
];
