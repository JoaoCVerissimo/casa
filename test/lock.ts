import { hashed, bytes, keysOf } from '../src/mine/secret.ts';

/**
 * The lock of the house in the tests. The password is no secret, and it is made in a moment instead of a second, so it
 * is of no use for a real one.
 */
export const PASSWORD = 'only for the tests, never for a house';
const [ROUNDS, SALT] = [1000, 'dGhlLXRlc3RzLW9mLWNhcw'];

/** What `testLock()` makes, for the server the tests run against. */
export const LOCK = '1.1000.dGhlLXRlc3RzLW9mLWNhcw.2khXGM8lZw7BNm0ueHLBLIgmNthym1Ii8pfwkh_m4BA';

export async function testLock(password = PASSWORD): Promise<string> {
  const { shown } = await keysOf(password, bytes(SALT), ROUNDS);
  return `1.${ROUNDS}.${SALT}.${await hashed(bytes(shown))}`;
}
