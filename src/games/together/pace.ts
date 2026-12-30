/**
 * How often to ask whether the other one has moved. Every question costs the server a little, and there are only so many
 * of them in a month. Whoever has just moved gets an answer soon, and whoever thinks for a quarter of an hour does not
 * mind a few seconds more.
 *
 * What costs nothing ends at half a million questions a month at Upstash, and at a million at Vercel, where the whole house
 * would be closed after that. So the database has to be the first one that has had enough. Then the server says so, and
 * after a few more tries nobody asks any more, see `asker.ts`.
 */

const [MINUTE, HOUR] = [60, 3600];

/**
 * Seconds until the next question, or null if it is not worth it any more. Then somebody has to come back first.
 * `quiet` is for how many seconds nothing has happened, neither on the board nor in front of it.
 */
export function pace(quiet: number, { waiting, hidden }: { waiting: boolean; hidden: boolean }): number | null {
  if (quiet > 2 * HOUR) return null;
  const calm = quiet < MINUTE / 2 ? 2 : quiet < 3 * MINUTE ? 3 : quiet < 10 * MINUTE ? 6 : quiet < 30 * MINUTE ? 15 : MINUTE;
  // Nobody is looking, or it is their own turn and there is hardly anything to hear.
  return hidden || !waiting ? Math.max(15, calm) : calm;
}

/** After something went wrong, longer every time. */
export const later = (tries: number): number => Math.min(30, 2 ** tries);
