/** The places in the music room, and what each of them says. */
export const sheets = [
  { id: 'player', name: 'The record player', label: 'The record player', text: 'Everything on it works. Take hold of the needle, the record or the knobs.' },
  { id: 'records', name: 'The records', label: 'The records', text: 'Look through the crate and put one on.' },
  { id: 'piano', name: 'The piano', label: 'The piano', text: 'Learn to play it, from how to sit down to pieces with both hands. Or just play.' },
] as const;
export type SheetId = (typeof sheets)[number]['id'];
