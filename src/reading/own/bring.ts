import { chaptersIn } from '../../lib/chaptered';
import { many } from '../../lib/numbers';
import { Plainly } from '../../lib/plainly';
import { agreed, allTagged, nameOf, type Tagged } from '../../lib/tagged';
import { BOOKS } from '../books';
import { begins } from '../text/chapters';
import { languageOf } from '../text/language';
import { PACE } from '../text/sentences';
import { read } from './opener';
import { type Card, put, type Track } from './store';

/** What somebody can bring along, for the window that asks which file it should be. */
export const TAKES = '.epub,.pdf,.txt,.md,.html,.htm,.xhtml,.mp3,.m4a,.m4b,.ogg,.oga,.opus,.flac,.wav,.aac,application/epub+zip,application/pdf,text/plain,text/html,audio/*';
/** If I get better at reading files, this gets one more, and everybody's books are read once more. */
export const MADE = 1;

const sounds = (file: File) => file.type.startsWith('audio/') || /\.(?:mp3|m4a|m4b|ogg|oga|opus|flac|wav|aac)$/i.test(file.name);
const bare = (text: string) => text.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();

/** Its place in the house. For some books there is one already, waiting for somebody who has them. */
function idFor(title: string, taken?: string): string {
  if (taken) return taken;
  const waiting = BOOKS.find((b) => b.bring && (`${bare(title)} `.startsWith(`${bare(b.title)} `) || `${bare(title)} `.startsWith(`${bare(b.title).replace(/^the /, '')} `)));
  return waiting?.id ?? `own-${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36)}`;
}
const today = () => new Date().toLocaleDateString('sv');

/** A sound file is one chapter, unless it says that there are many in it. */
async function tracksIn({ file, seconds, tags }: Tagged): Promise<Track[]> {
  const cuts = await chaptersIn(file, tags, seconds);
  if (!cuts.length) return [{ title: tags.title ?? nameOf(file.name), seconds }];
  return cuts.map(({ title, at }, i) => ({ title, seconds: (cuts[i + 1]?.at ?? seconds) - at, ...(i && { more: true as const }) }));
}

/** Takes the files somebody has brought, and puts them on the shelf. Nothing leaves the computer. */
export async function shelve(files: File[], { id, report }: { id?: string; report?: (share: number) => void } = {}): Promise<{ cards: Card[]; wrong: string[] }> {
  const cards: Card[] = [];
  const wrong: string[] = [];
  const spoken = files.filter(sounds);
  // Somebody reads, in one file or in many: that is one book.
  if (spoken.length) {
    const { good, wrong: bad } = await allTagged(spoken);
    for (const { name } of bad) wrong.push(`${name}: this browser cannot play it. If it comes from a shop, it may be locked.`);
    if (good.length) {
      const tags = good.map((it) => it.tags);
      const title = agreed(tags.map((t) => t.album)) ?? (good.length === 1 ? (tags[0]!.title ?? nameOf(good[0]!.file.name)) : `${many(good.length, 'recording')}`);
      const tracks = (await Promise.all(good.map(tracksIn))).flat();
      const card: Card = {
        id: idFor(title, id),
        title,
        author: agreed(tags.map((t) => t.artist)) ?? agreed(tags.map((t) => t.albumArtist)) ?? '',
        lang: languageOf(tracks.map((t) => t.title).join(' ')),
        added: today(),
        letters: tracks.reduce((sum, t) => sum + Math.round(t.seconds * PACE), 0),
        kind: 'sound',
        tracks,
        sort: 'sound',
        bytes: good.reduce((sum, { file }) => sum + file.size, 0),
        made: MADE,
      };
      await put(card, null, good.map((it) => it.file));
      cards.push(card);
    }
  }
  const written = files.filter((file) => !sounds(file));
  for (const [i, file] of written.entries()) {
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const { words, sort } = await read(data, file.name, (share) => report?.((i + share) / written.length));
      const card: Card = {
        id: idFor(words.title, i ? undefined : id),
        title: words.title,
        author: words.author,
        lang: words.lang,
        added: today(),
        letters: begins(words).at(-1)!,
        kind: 'words',
        ...(words.scanned && { scanned: true }),
        sort,
        bytes: file.size,
        made: MADE,
      };
      await put(card, words, [file]);
      cards.push(card);
    } catch (e) {
      if (!(e instanceof Plainly)) console.error(e);
      wrong.push(`${file.name}: ${e instanceof Plainly ? e.message : 'this one does not open. It may be damaged.'}`);
    }
    report?.((i + 1) / written.length);
  }
  return { cards, wrong };
}
