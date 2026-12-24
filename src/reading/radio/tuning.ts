/** Where somebody is turning the radio to, before they let go. The one in the room and the one on its sheet follow each other. */
class Tuning {
  letter: number | null = null;
  private listeners = new Set<() => void>();
  listen(hear: () => void): void {
    this.listeners.add(hear);
  }
  to(letter: number | null): void {
    if (letter === this.letter) return;
    this.letter = letter;
    for (const hear of this.listeners) hear();
  }
}
export const tuning = new Tuning();
