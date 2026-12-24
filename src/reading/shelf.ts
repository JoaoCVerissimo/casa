import { type Book, BOOKS } from './books';
import { type Look, lookOfBook, lookOfCard } from './covers/look';
import { type Card, cards, changed } from './own/store';

/** What stands in the bookcase: the books of the house, and whatever somebody has brought along. */
export interface Item {
  id: string;
  look: Look;
  /** It belongs to the house. */
  book?: Book;
  /** Somebody has brought it. That can be a copy of one the house only keeps a place for. */
  card?: Card;
}

const all = (own: readonly Card[]): Item[] => [
  ...BOOKS.map((book): Item => {
    const card = own.find(({ id }) => id === book.id);
    const look = lookOfBook(book);
    return card ? { id: book.id, book, card, look: { ...look, waiting: false } } : { id: book.id, book, look };
  }),
  ...own.filter(({ id }) => !BOOKS.some((b) => b.id === id)).map((card): Item => ({ id: card.id, card, look: lookOfCard(card) })),
];

class Shelf {
  items: readonly Item[] = all([]);
  /** True once the browser has said which ones it keeps. */
  asked = false;
  private listeners = new Set<() => void>();

  constructor() {
    changed(() => void this.look());
    void this.look();
  }
  listen(hear: () => void): void {
    this.listeners.add(hear);
  }
  find(id: string): Item | undefined {
    return this.items.find((it) => it.id === id);
  }
  /** Looks once more which books the browser keeps. */
  async look(): Promise<void> {
    this.items = all(await cards());
    this.asked = true;
    for (const hear of this.listeners) hear();
  }
}
export const shelf = new Shelf();
