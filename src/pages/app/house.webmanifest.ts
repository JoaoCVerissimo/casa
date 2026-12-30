import type { APIRoute } from 'astro';
import { SHOWN, SIZES } from '../../pocket/shown';

/** What a phone or a computer has to know to make an app out of the house: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest */
const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const room = (id: string, name: string, description: string) => ({ name, description, url: `${base}${id}/`, icons: [{ src: `${base}app/door-192.png`, sizes: '192x192' }] });

const house = {
  // An app knows by this that it is still the same one, even if everything else in here changes.
  id: base,
  name: 'Bigger on the inside',
  short_name: 'Casa',
  description: 'A house full of rooms: a gym, a workshop, games, books, music and more.',
  lang: 'en-GB',
  start_url: base,
  scope: base,
  display: 'standalone',
  background_color: '#2b1a10',
  theme_color: '#2b1a10',
  categories: ['productivity', 'utilities', 'fitness', 'games'],
  icons: SIZES.flatMap((n) => [
    { src: `${base}app/door-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' },
    { src: `${base}app/shaped-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'maskable' },
  ]),
  // Where a long press on the icon leads.
  shortcuts: [
    room('gym/workout', 'Workout', 'What to train today'),
    room('workshop', 'Workshop', 'All the tools'),
    room('games', 'Games', 'Chess, pool, patience and pinball'),
    room('finance/vault', 'The vault', 'The film I want to be reminded of'),
  ],
  screenshots: [
    ...SHOWN.map(([id, label]) => ({ src: `${base}app/${id}.jpg`, sizes: '720x1280', type: 'image/jpeg', form_factor: 'narrow', label })),
    ...SHOWN.map(([id, label]) => ({ src: `${base}share/${id}.jpg`, sizes: '1200x630', type: 'image/jpeg', form_factor: 'wide', label })),
  ],
};

export const GET: APIRoute = () => new Response(JSON.stringify(house), { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } });
