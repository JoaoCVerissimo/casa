import { told } from '../lib/plainly';
import { BOOKS, FIRST } from './books';
import { type Look, lookOfBook, lookOfCard } from './covers/look';
import { cardOf, changed } from './own/store';
import { lying } from './places';
import { teller } from './tell/teller';
import { type Volume, volume } from './volume';

/** The book that lies on the table. The shelf puts one there, the open book shows it, and the radio reads it. */
class Table {
  volume: Volume | null = null;
  look: Look | null = null;
  /** Why there is nothing to read. */
  problem = '';
  private coming: { id: string; then: Promise<Volume | null> } | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    changed(() => void this.check());
  }

  /** The one that lies there, or will as soon as somebody looks. */
  get id(): string {
    return this.coming?.id ?? this.volume?.id ?? (lying.id || FIRST);
  }

  listen(hear: () => void): void {
    this.listeners.add(hear);
  }
  private tell(): void {
    for (const hear of this.listeners) hear();
  }

  /** What it looks like from the outside. */
  async lookOf(id: string): Promise<Look | null> {
    const card = await cardOf(id).catch(() => undefined);
    const book = BOOKS.find((b) => b.id === id);
    // Whoever brings a copy of a book that has a place here gets the cover that has been waiting for it.
    if (card && !book) return lookOfCard(card);
    return book ? { ...lookOfBook(book), waiting: !!book.bring && !card } : null;
  }

  /** Opens a book, or the one that has been there before. */
  lay(id = this.id): Promise<Volume | null> {
    if (this.coming?.id === id) return this.coming.then;
    if (this.volume?.id === id) return Promise.resolve(this.volume);
    const mine = { id, then: this.open(id) };
    this.coming = mine;
    void mine.then.finally(() => {
      if (this.coming === mine) this.coming = null;
      this.tell();
    });
    this.tell();
    return mine.then;
  }

  private async open(id: string): Promise<Volume | null> {
    // Nobody hears this one before somebody else can say that they would rather have another.
    await Promise.resolve();
    const wanted = () => this.coming?.id === id;
    this.problem = '';
    try {
      const [it, look] = await Promise.all([volume(id), this.lookOf(id)]);
      if (!wanted()) {
        it.close();
        return null;
      }
      this.volume?.close();
      [this.volume, this.look] = [it, look];
      lying.id = id;
      teller.take(it);
      return it;
    } catch (e) {
      if (wanted()) this.problem = told(e);
      return null;
    }
  }

  /** Somebody may have thrown it away, or brought a copy of it. */
  private async check(): Promise<void> {
    const { volume: it } = this;
    if (!it?.own || (await cardOf(it.id).catch(() => undefined))) return;
    teller.take(null);
    it.close();
    this.volume = this.look = null;
    lying.id = '';
    this.tell();
  }
}
export const table = new Table();
