/**
 * Every tool in the workshop. To make a new one:
 *
 * 1. Give it a line in this list. It gets a page of its own, `/workshop/<id>/`, and a link in the workshop.
 * 2. Write what it does in `tools/<id>.ts`. It only gets loaded when somebody picks the tool up.
 * 3. Build the thing itself in `things/<id>.ts`, and give it a place in `plan.ts`.
 *
 * Nothing in this file may need a browser, because the pages are made from it.
 */
export interface Tool {
  id: string;
  /** What it is called, on its label and at the top of its sheet. */
  name: string;
  /** What it is for, in a sentence or two. */
  text: string;
  /** Needs more room than the others: for charts, and for pictures you work on. */
  wide?: boolean;
}

export const tools = [
  { id: 'gold', name: 'Gold and silver', text: 'What an ounce costs right now, and what yours is worth.' },
  { id: 'bitcoin', name: 'Bitcoin', text: 'What it costs right now, trade by trade.' },
  { id: 'cycles', name: 'Bitcoin cycles', text: 'The price next to its realized, balanced and terminal price, since the beginning.', wide: true },
  { id: 'random', name: 'Random number', text: 'Pick two numbers. The drum picks one in between.' },
  { id: 'pdf', name: 'Picture to PDF', text: 'A picture becomes a page. A few of them can share one.' },
  { id: 'crop', name: 'Crop', text: 'Cut a picture to size.', wide: true },
  { id: 'convert', name: 'Converter', text: 'Pictures and videos, from any format into another. It says so when something would get lost.' },
  { id: 'metadata', name: 'Metadata', text: 'Everything a picture knows about itself, and a clean copy without it.' },
  { id: 'hide', name: 'Files in a picture', text: 'Put files inside a picture, or get them out again.' },
  { id: 'xray', name: 'X-ray', text: 'What is hidden in a picture: files, words, and what its colours keep to themselves.', wide: true },
  { id: 'lock', name: 'Lock a file', text: 'Protect any file with a password.' },
] as const satisfies Tool[];

export type ToolId = (typeof tools)[number]['id'];
