/** Everything in the library that leads somewhere: what it says when somebody points at it, and what the search finds. */
import { links } from '../data/profile';

export const things = [
  { id: 'workshop', label: 'The workshop' },
  { id: 'gym', label: 'The gym' },
  { id: 'music', label: 'The music room' },
  { id: 'finance', label: 'The finance room' },
  { id: 'planetarium', label: 'The planetarium' },
  { id: 'reading', label: 'The reading room' },
  { id: 'games', label: 'The games room' },
  { id: 'study', label: 'The study' },
  { id: 'kitchen', label: 'The kitchen' },
  { id: 'rules', label: 'House rules' },
  { id: 'key', label: 'The key' },
  { id: 'paper', label: 'The morning paper' },
  { id: 'cat', label: 'GitHub', out: links.github },
  { id: 'owl', label: 'LinkedIn', out: links.linkedin, over: true },
] as const satisfies { id: string; label: string; out?: string; over?: boolean }[];

/** The card catalogue. It leads nowhere by itself, so the search does not find it. But it is where the search begins. */
export const catalogue = { id: 'find', label: 'Find something', key: '/' } as const;
