/**
 * What goes into the trunk, and what happens when two devices have both changed the same thing since they last heard of
 * each other. Everything that is not in this list stays on the device it was made on.
 */

/** Makes one out of two. `base` is what both of them knew the last time, and `newer` says that mine has changed after theirs. */
export type Rule = (base: unknown, mine: unknown, theirs: unknown, newer: boolean) => unknown;

type Bag = Record<string, unknown>;
const bag = (it: unknown): Bag => (typeof it === 'object' && it !== null && !Array.isArray(it) ? (it as Bag) : {});
export const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Whoever has changed it wins, and if both have, whoever did it last. A game is one of these: half of one and half of another is none. */
export const whole: Rule = (base, mine, theirs, newer) => (same(mine, theirs) || same(theirs, base) ? mine : same(mine, base) ? theirs : theirs === undefined || (newer && mine !== undefined) ? mine : theirs);

/** Many things with a name each. What one of them has put in is there for both, and what one of them has thrown away is gone for both. */
export const each = (rule: Rule = whole): Rule => (base, mine, theirs, newer) => {
  const [b, m, t] = [bag(base), bag(mine), bag(theirs)];
  const all = [...new Set([...Object.keys(t), ...Object.keys(m)])].map((name) => [name, rule(b[name], m[name], t[name], newer)] as const);
  return Object.fromEntries(all.filter(([, it]) => it !== undefined));
};

/** Some parts of it have a rule of their own. The others stay together. */
export const parts = (rules: Record<string, Rule>): Rule => (base, mine, theirs, newer) => {
  if (mine === undefined || theirs === undefined) return mine ?? theirs;
  const [b, m, t] = [bag(base), bag(mine), bag(theirs)];
  const rest = (it: Bag) => Object.fromEntries(Object.entries(it).filter(([name]) => !Object.hasOwn(rules, name)));
  const all = bag(whole(base === undefined ? undefined : rest(b), rest(m), rest(t), newer));
  for (const [name, rule] of Object.entries(rules)) {
    const it = rule(b[name], m[name], t[name], newer);
    if (it !== undefined) all[name] = it;
  }
  // In the order the others have it, so that nothing looks different that is not.
  return Object.fromEntries([...new Set([...Object.keys(t), ...Object.keys(all)])].filter((name) => name in all).map((name) => [name, all[name]]));
};

/** A list of what has happened, each at its own moment. */
export const diary: Rule = (base, mine, theirs, newer) => {
  if (mine === undefined || theirs === undefined) return mine ?? theirs;
  const by = (it: unknown): Bag => Object.fromEntries((Array.isArray(it) ? (it as Bag[]) : []).map((entry) => [String(entry.at), entry]));
  return Object.values(bag(each()(by(base), by(mine), by(theirs), newer))).sort((a, b) => String((a as Bag).at).localeCompare(String((b as Bag).at)));
};

/** The one with the larger `name`, no matter who has changed it last. */
const later = (name: string): Rule => (base, mine, theirs, newer) => {
  const [m, t] = [bag(mine)[name], bag(theirs)[name]] as [never, never];
  return mine !== undefined && theirs !== undefined && !same(mine, base) && !same(theirs, base) && m !== t ? (m > t ? mine : theirs) : whole(base, mine, theirs, newer);
};
const number = (it: unknown) => (typeof it === 'number' ? it : 0);
const most: Rule = (_, mine, theirs) => Math.max(number(mine), number(theirs));
/** Nought is not a record, it only means that there is none yet. */
const least: Rule = (_, mine, theirs) => Math.min(number(mine) || Infinity, number(theirs) || Infinity) % Infinity || 0;

export const THINGS: Record<string, Rule> = {
  'gym:diary': diary,
  'gym:wish': parts({ swaps: each(), weights: each() }),
  // Where somebody is in a book is where they have read last.
  'reading:places': parts({ all: each(later('when')) }),
  // A lesson that is done stays done, wherever that was. What somebody knows about a piece is what they have played last.
  'music:piano': parts({ done: each(), pieces: each(later('when')) }),
  'workshop:savings': whole,
  'finance:list': whole,
  'games:chess': whole,
  'games:pool': parts({ best: least }),
  'games:patience': parts({ won: most }),
  // Yesterday's cards are of no use to anybody.
  'games:patience-today': later('day'),
  'games:pinball': parts({ best: most }),
  // Whoever has begun a game with somebody on the phone can go on with it at the computer.
  'games:together': parts({ keys: each(), tables: each() }),
  'games:best': whole,
  // The same chair at a table in the back room, no matter which device somebody sits down with.
  'backroom:poker': parts({ keys: each() }),
  'backroom:sueca': parts({ keys: each() }),
  'backroom:bisca': parts({ keys: each() }),
  // A recipe stays the way somebody has written it last. Whatever is thrown away on one of them can be taken back on all.
  'kitchen:recipes': parts({ mine: each(later('changed')), bin: each() }),
  // One writes it at the table, the other one ticks it off in the shop.
  'kitchen:list': parts({ recipes: each(), own: each(), ticked: each() }),
};
/** What that is, for whoever wants to know. */
export const SAYS = 'Your workouts with the exercises and weights you have chosen, where you are in every book, how far you are at the piano, your recipes and your shopping list, your savings plan, the shares on your board, the games you have not finished, also those with somebody else, what they call you in the back room, and your records.';
