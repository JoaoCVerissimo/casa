/** What a browser and the server say to each other about the tube post: notes that can be read once, and lines between two devices. */

/** For how long a note waits for somebody, in seconds. */
export const WAITS = { hour: 3600, day: 24 * 3600, week: 7 * 24 * 3600 } as const;
export type Wait = keyof typeof WAITS;
/** For how long whoever has opened a note can ask for it again, in case the answer got lost. In seconds. */
export const AGAIN = 120;
/** For how long a line waits for somebody at the other end. */
export const RINGS = 15 * 60;

/** Which of the two says something: whoever has come with the code, or whoever has made it. */
export type End = 'guest' | 'host';

export type Ask =
  /** Only for whoever lives here. */
  | { do: 'leave'; proof: string; id: string; text: string; wait: Wait }
  | { do: 'ring'; proof: string; id: string }
  /** For whoever has the code. The id is made out of it, and nobody can make the code out of the id. */
  | { do: 'peek'; id: string }
  /** `word` is made up by whoever opens it. Only the same word gets the same note once more. */
  | { do: 'open'; id: string; word?: string }
  | { do: 'say'; id: string; as: End; text: string }
  | { do: 'hear'; id: string; from: End }
  | { do: 'away'; id: string };
export type What = 'note' | 'line';
export type Why = 'closed' | 'no' | 'slow' | 'gone';
export type Reply = { ok: true } | { what: What } | { text: string | null } | { why: Why };

/** So long can a note be once it is locked, in letters. */
export const LONG = 60_000;
/** And so long before that, for whoever writes one. */
export const LETTERS = 10_000;
