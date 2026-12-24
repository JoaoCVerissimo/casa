import { ask, type Kept, sparing } from '../../lib/ask';

/** Who is in space at the moment. The Launch Library knows that as well. */
export interface Person {
  name: string;
  /** Who has sent them, in a few letters, and when they left. */
  by: string;
  since: number;
}
interface Theirs {
  name?: string;
  agency?: { abbrev?: string; name?: string } | null;
  last_flight?: string | null;
  type?: { name?: string } | null;
}
/** A dog and a doll at the wheel of a car are on their list, too. */
export const tidy = (all: readonly Theirs[]): Person[] =>
  all.filter((a) => a.name && a.type?.name !== 'Non-Human').map((a) => ({ name: a.name!, by: a.agency?.abbrev ?? '', since: Date.parse(a.last_flight ?? '') || 0 })).sort((a, b) => a.since - b.since);

export const people = (): Promise<Kept<Person[]>> =>
  sparing('people 1', 12 * 60, async () => tidy((await ask<{ results: Theirs[] }>('https://ll.thespacedevs.com/2.3.0/astronauts/?in_space=true&limit=60&mode=normal', 20)).results));
