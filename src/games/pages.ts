/** The places in the games room, and what each of them says. Nothing in here may need a browser, because the pages are made from it. */
export interface Sheet {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  text: string;
}

export const games = [
  { id: 'chess', name: 'Chess', text: 'Against the house, which plays as well as you ask it to, or against somebody you send a link.' },
  { id: 'pool', name: 'Pool', text: 'Clear the table in as few shots as you can, or play against somebody you send a link.' },
  { id: 'patience', name: 'Patience', text: 'The old one, with seven piles. Every deal in here can be won, and once a day everybody gets the same one.' },
  { id: 'pinball', name: 'Pinball', text: 'Five balls and two flippers, uphill through Lisbon.' },
] as const satisfies Sheet[];
export type GameId = (typeof games)[number]['id'];

export const sheets = [
  ...games,
  { id: 'books', name: 'How to play', text: 'A book for each game, with pictures that move. They were made with the games themselves, so whatever you see in there can be done at the table.' },
] as const satisfies Sheet[];
export type SheetId = (typeof sheets)[number]['id'];

/** What is printed on each of the books, and what it is about. */
export const TITLES: Record<GameId, { title: string; about: string }> = {
  chess: { title: 'Chess, from the Beginning', about: 'From where the pieces stand to a whole game. If you have never played, begin on the first page.' },
  pool: { title: 'Pool, or Where the White One Goes', about: 'Where to aim, what happens to the white ball after that, and how to make something else happen.' },
  patience: { title: 'Patience, and How to Have It', about: 'What goes where, what to do first, and what to leave for later.' },
  pinball: { title: 'Pinball, Uphill', about: 'What everything on the board is good for, and how to keep the ball away from the hole.' },
};
