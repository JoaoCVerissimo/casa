/** What time it is in the house. It is not always the time outside: somebody may have turned the clock. */
export const clock = { now: (): number => Date.now() };
export const now = (): number => clock.now();
