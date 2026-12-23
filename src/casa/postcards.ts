import { year } from './moments';
import frames from './postcards/frames.json';

/** The postcards of every room, for the page to choose from. All of this happens while the site is being built. */

const files = import.meta.glob<string>('./postcards/*.avif', { eager: true, query: '?url', import: 'default' });
const KINDS = ['wide', 'tall'] as const;

const style = (all: Record<string, number>) => Object.entries(all).map(([name, value]) => `--${name}:${value}`).join(';');

/** All of them of one room, or nothing if it is so new that nobody has taken any. */
export function postcards(room: string) {
  const name = (room || 'library') as keyof typeof frames;
  if (!frames[name]) return null;
  const { stand, ...both } = frames[name];
  return {
    /** Where somebody stands, for the sums in `style.css`. */
    stand: style(stand),
    /** For a wide window and for a tall one: how much of the room is on it, and one picture for every time of the day. */
    kinds: KINDS.map((kind) => ({
      frame: style({ side: both[kind].side, above: both[kind].up, below: both[kind].down }),
      cards: Object.keys(files).filter((f) => f.startsWith(`./postcards/${name}-${kind}-`)).sort().map((f) => files[f]!),
    })),
    year: year(),
  };
}
