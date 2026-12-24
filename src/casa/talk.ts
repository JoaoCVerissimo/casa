/** Somebody is talking, such as whoever reads a book aloud. Music in another room gets softer for as long as that goes on. */
const heard = new Set<(on: boolean) => void>();
let on = false;

export const talk = {
  get on(): boolean {
    return on;
  },
  set on(now) {
    if (now === on) return;
    on = now;
    for (const hear of heard) hear(on);
  },
  listen(hear: (on: boolean) => void): void {
    heard.add(hear);
  },
};
