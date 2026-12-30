/** Somebody who wants to know when something has changed. */
export type Ear = () => void;

/** Something that more than one is interested in, like a game: the table it is on, and the sheet next to that. */
export class Heard {
  private ears = new Set<Ear>();
  hear(ear: Ear): void {
    this.ears.add(ear);
  }
  protected tell(): void {
    for (const ear of this.ears) ear();
  }
}
