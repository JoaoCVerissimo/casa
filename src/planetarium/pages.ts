/** The places in the planetarium, and what each of them says. Nothing in here may need a browser, because the pages are made from it. */
export interface Sheet {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  text: string;
}

export const sheets = [
  { id: 'sky', name: 'The sky', text: 'What is above Lisbon right now, clouds or not. Look around, and touch whatever you want to know more about.' },
  { id: 'missions', name: 'Missions', text: 'Where everything we have sent to other worlds is right now, and how it got there.' },
  { id: 'launches', name: 'Launches', text: 'What flies next, what has just flown, and whether it came back.' },
  { id: 'orbit', name: 'Around the Earth', text: 'The space station, and whatever else goes around up there. Find out when to look up.' },
  { id: 'news', name: 'News from space', text: 'What people write about it today.' },
] as const satisfies Sheet[];
export type SheetId = (typeof sheets)[number]['id'];
