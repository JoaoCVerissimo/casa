/** The places in the games room, and what each of them says. Nothing in here may need a browser, because the pages are made from it. */
export interface Sheet {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  text: string;
}

export const sheets = [
  { id: 'chess', name: 'Chess', text: 'Against the house. It plays as well as you ask it to.' },
  { id: 'pool', name: 'Pool', text: 'Clear the table. The fewer shots, the better.' },
  { id: 'patience', name: 'Patience', text: 'The old one, with seven piles. Every deal in here can be won.' },
  { id: 'pinball', name: 'Pinball', text: 'Five balls and two flippers, uphill through Lisbon.' },
] as const satisfies Sheet[];
export type SheetId = (typeof sheets)[number]['id'];
