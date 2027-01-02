/**
 * What somebody takes along with the key, see `docs/how-it-works.md`. `scripts/finish.ts` writes the list once the site
 * is built, the sheet next to the key packs what is on it, and `keeper.ts` hands it out when there is no internet.
 * Nothing in here needs a browser.
 */

/** One file: its address, and how many bytes travel for it. */
export interface Piece {
  at: string;
  bytes: number;
}
/** The house is what everything else needs. The others are large, and not everybody wants them. */
export const BUNDLES = ['house', 'engines', 'records', 'words'] as const;
export type Bundle = (typeof BUNDLES)[number];

export interface List {
  /** Another one whenever anything has changed. */
  version: string;
  /** Where the house begins: a slash, or more than that. */
  base: string;
  /** Whatever keeps its address when what is in it changes. The whole house gets new ones with every version. */
  pages: Piece[];
  /** Whatever is called after what is in it. So whoever has one of these never needs it again. */
  parts: Record<Bundle, Piece[]>;
  /** Old addresses, and where they lead now. */
  moved: Record<string, string>;
}

/** The converter's two engines are that large, and nothing else is. What reads scans is smaller, and not everybody needs it either. */
const HEAVY = 3e6;
/**
 * Which bundle a file belongs to. On the way, nobody needs the pictures that go along with a link, those that a browser only
 * looks at to make an app, or a second icon for the tab. But Safari reads what the app is called with every page, and as long
 * as nobody answers that, the page has not arrived.
 */
export function bundleOf(file: string, bytes: number): Bundle | null {
  if (/^share\/|^app\/.*\.(png|jpg)$|^favicon\.ico$/.test(file)) return null;
  if (file.endsWith('.mp3')) return 'records';
  // Small ones, but there are hundreds of them.
  if (/^_astro\/words-(?:en|pt)-\d/.test(file)) return 'words';
  if (/^_astro\/(?:tesseract|[a-z]+\.traineddata)/.test(file)) return 'engines';
  return file.endsWith('.wasm') && bytes > HEAVY ? 'engines' : 'house';
}

/** What these bundles are made of, and the house always comes along. */
export const wanted = (list: List, bundles: readonly Bundle[]): Piece[] => BUNDLES.filter((b) => b === 'house' || bundles.includes(b)).flatMap((b) => list.parts[b]);
export const weight = (pieces: readonly Piece[]): number => pieces.reduce((sum, { bytes }) => sum + bytes, 0);

/** What somebody asks for: a `page`, where the newest one counts, a `part` of the house, or something that is none of our business. */
export function wayOf({ method, mode, url }: { method: string; mode: string; url: string }, { base }: Pick<List, 'base'>, origin: string): 'page' | 'part' | null {
  const { origin: from, pathname } = new URL(url);
  // Whatever needs a server has to come from there, or not at all.
  if (method !== 'GET' || from !== origin || !pathname.startsWith(base) || pathname.startsWith(`${base}api/`)) return null;
  // What can be found in here keeps its address as well. An old keeper stays until the last window is closed, and its list knows none of the new rooms.
  if (mode === 'navigate' || pathname === `${base}everything.json`) return 'page';
  // The page itself asks for a page when it wants to know whether the house has been rebuilt. Only the real one knows that.
  return /\.\w+$/.test(pathname) ? 'part' : null;
}

/** The address a page is kept at. */
export function pageOf(path: string, { moved, pages, base }: List): string {
  const whole = /\/$|\.\w+$/.test(path) ? path : `${path}/`;
  const at = moved[whole] ?? whole;
  return pages.some((p) => p.at === at) ? at : `${base}404.html`;
}

/**
 * Whether a server has answered. One in trouble is as good as none, but if it says that there is no such page, that is an
 * answer. When there is nobody at all, Firefox still hands over an answer, and what it says is `error`.
 */
export const answered = (it: Pick<Response, 'type' | 'status'> | undefined): boolean => !!it && it.type !== 'error' && it.status < 500;

/** Browsers ask for sounds a piece at a time. The first and the last byte of it, `null` for all of it, or `false` if there is no such piece. */
export function piece(range: string | null, size: number): [from: number, to: number] | null | false {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? '') ?? [];
  if (!from && !to) return null;
  // Without a beginning, it means so many bytes from the end.
  const [a, b] = from ? [Number(from), Math.min(size - 1, to ? Number(to) : Infinity)] : [Math.max(0, size - Number(to)), size - 1];
  return a > b ? false : [a, b];
}
