/** What time it is. The house has its own idea of that, see `Casa.wholeDay`, and a sheet of paper should agree with the clocks on the wall. Sometimes it is there before them. */
export const clock = { now: (): number => (globalThis as { casa?: { now(): number } | null }).casa?.now() ?? Date.now() };
