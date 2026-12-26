import { keysOf, type Keys } from '../mine/secret';
import { invent } from '../workshop/kit/strength';

/**
 * A code is all somebody needs to open a capsule: three times four letters, so that it can be typed on a phone or read
 * out loud. Both the name of the capsule and the key to it are made out of the code. The server only gets the name.
 */
const GROUPS = 3;
/** Making them takes a moment, for whoever would like to try them all. There are so many that it takes far longer than there has been anything. */
const ROUNDS = 300_000;
const SALT = new TextEncoder().encode('casa: tube post');

export const newCode = (): string => invent(GROUPS);

/** What somebody has typed, the way it was meant, or null if that can't be one. Capitals, spaces and a missing dash do not matter. */
export function codeIn(text: string): string | null {
  const bare = text.toLowerCase().replace(/[^a-z0-9]/g, '');
  return /^[a-hjkmnp-z2-9]{12}$/.test(bare) ? bare.match(/.{4}/g)!.join('-') : null;
}

const made = new Map<string, Promise<Keys>>();
export function keysTo(code: string): Promise<Keys> {
  let it = made.get(code);
  if (!it) made.set(code, (it = keysOf(code, SALT, ROUNDS)));
  return it;
}
