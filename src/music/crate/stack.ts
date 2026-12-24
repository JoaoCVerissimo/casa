import { deck } from '../player/deck';
import { ALBUMS, type Album } from '../records';

/** Something in the crate. Without an album, it is the white sleeve at the end, which has room for whatever somebody brings along. */
export interface Item {
  album: Album | null;
}

/** What there is to look through, and which one of them somebody is looking at. The crate goes by this, and so does the sheet next to it. */
class Stack {
  readonly items: Item[] = [...ALBUMS.map((album) => ({ album })), { album: null }];
  at: number;
  /** Somebody wants to bring their own music. The sheet knows how to ask for it. */
  ask?: () => void;
  /** Somebody takes the one they are looking at out of the crate. */
  take?: () => void;
  /** Somebody wants a film to be on by the time they get to the player. That is the end of its address. */
  wish = '';
  private listeners = new Set<() => void>();

  constructor() {
    // The one that is on the player already is the least interesting.
    this.at = Math.max(0, this.items.findIndex((_, i) => !this.out(i)));
    deck.listen(() => this.tell());
  }

  get item(): Item {
    return this.items[this.at]!;
  }

  /** Whether that one is on the player, and not in the crate. */
  out(i: number): boolean {
    const { album } = this.items[i]!;
    return !!album && deck.on?.album === album;
  }

  go(to: number): void {
    const at = Math.min(this.items.length - 1, Math.max(0, to));
    if (at === this.at) return;
    this.at = at;
    this.tell();
  }

  /** Puts the one somebody is looking at on the player. False if there is nothing in it yet. */
  put(): boolean {
    const { album } = this.item;
    if (!album) {
      this.ask?.();
      return false;
    }
    if (!this.out(this.at)) {
      this.take?.();
      deck.put({ album, side: 0 }, true);
    }
    return true;
  }

  /** Somebody has brought something along. It goes into the white sleeve. */
  bring(album: Album): void {
    this.at = this.items.length - 1;
    this.item.album = album;
    this.tell();
  }

  listen(hear: () => void): void {
    this.listeners.add(hear);
  }
  tell(): void {
    for (const hear of this.listeners) hear();
  }
}

export const stack = new Stack();
