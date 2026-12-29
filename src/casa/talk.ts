/** Somebody is talking, such as whoever reads a book aloud, or a film. Music in another room gets softer for as long as that goes on. */
const heard = new Set<(on: boolean) => void>();
/** There can be more than one, and it only gets loud again once all of them are done. */
const voices = new Set<object>();

export const talk = {
  get on(): boolean {
    return voices.size > 0;
  },
  /** This one talks now, or does not any more. */
  says(who: object, on: boolean): void {
    const was = talk.on;
    if (on) voices.add(who);
    else voices.delete(who);
    if (talk.on !== was) for (const hear of heard) hear(talk.on);
  },
  listen(hear: (on: boolean) => void): void {
    heard.add(hear);
  },
};
