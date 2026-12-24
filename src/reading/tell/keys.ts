import { called, namesOf } from '../book/names';
import { cover, ready } from '../covers/print';
import { table } from '../table';
import type { Volume } from '../volume';
import { teller } from './teller';

/**
 * Keyboards and headphones have keys for this, and a phone shows what is on when it is locked. Browsers only offer that for
 * something that plays, and their own voices do not count. So it works for people who have recorded a book.
 */
export function keys(): void {
  const { mediaSession } = navigator;
  if (!mediaSession || typeof MediaMetadata === 'undefined') return;
  const press: Partial<Record<MediaSessionAction, () => void>> = {
    play: () => teller.play(),
    pause: () => teller.pause(),
    previoustrack: () => teller.turn(-1),
    nexttrack: () => teller.turn(1),
    seekbackward: () => teller.leap(-15),
    seekforward: () => teller.leap(15),
  };
  let mine = false;
  const hands = (on: boolean) => {
    if (on === mine) return;
    mine = on;
    for (const [name, go] of Object.entries(press)) {
      try {
        mediaSession.setActionHandler(name as MediaSessionAction, on ? go : null);
      } catch {
        // Not every browser knows all of them.
      }
    }
    if (!on) mediaSession.metadata = null;
  };
  let shown = '';
  let face: { of: Volume; src: string } | null = null;
  const write = () => {
    const { volume, person, on, chapter } = teller;
    if (!volume || !person || (!on && !mine)) return hands(false);
    hands(true);
    mediaSession.playbackState = on ? 'playing' : 'paused';
    const { look } = table;
    if (face?.of !== volume && look?.id === volume.id) {
      const it = cover(look, 256);
      const made = (face = { of: volume, src: '' });
      // It is printed as soon as the letters are here.
      void ready().then(() => {
        made.src = it.toDataURL('image/jpeg', 0.86);
        write();
      });
    }
    const name = called(namesOf(volume)[chapter]!);
    const now = `${volume.id} ${name} ${!!face?.src}`;
    if (now === shown) return;
    shown = now;
    mediaSession.metadata = new MediaMetadata({ title: name, artist: volume.author, album: volume.title, artwork: face?.src ? [{ src: face.src, type: 'image/jpeg' }] : [] });
  };
  teller.listen((news) => (news === 'state' || news === 'line' || news === 'near') && write());
}
