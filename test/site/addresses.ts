import { sheets as gym } from '../../src/gym/sheets';
import { sheets as music } from '../../src/music/pages';
import { tools } from '../../src/workshop/tools';

/** Every address in the house. Whatever gets added to one of these lists is in here by itself. */
export const pages = [
  '', 'shelf', 'book', 'tv',
  'workshop', ...tools.map((t) => `workshop/${t.id}`),
  'gym', ...gym.map((s) => `gym/${s.id}`),
  'music', ...music.map((s) => `music/${s.id}`),
];
