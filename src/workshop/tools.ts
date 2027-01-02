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
  { id: 'random', name: 'Random number', text: 'Pick two numbers. The drum picks one in between.' },
  { id: 'pdf', name: 'Picture to PDF', text: 'A picture becomes a page. A few of them can share one.' },
  { id: 'crop', name: 'Crop', text: 'Cut a picture to size.', wide: true },
  { id: 'convert', name: 'Converter', text: 'Pictures and videos, from any format into another. It says so when something would get lost.' },
  { id: 'metadata', name: 'Metadata', text: 'Everything a picture, a film or a sound knows about itself, and a clean copy without it.' },
  { id: 'hide', name: 'Files in a picture', text: 'Put files inside a picture, or get them out again.' },
  { id: 'xray', name: 'X-ray', text: 'What is hidden in a picture: files, words, and what its colours keep to themselves.', wide: true },
  { id: 'lock', name: 'Lock a file', text: 'Protect any file with a password.' },
  { id: 'cut', name: 'Cut a film', text: 'Keep the part of a film or a sound that you want. Nothing gets saved again for that, so nothing gets worse.', wide: true },
  { id: 'pages', name: 'PDF pages', text: 'Put several PDFs together, take one apart, or bring its pages into another order.', wide: true },
  { id: 'sign', name: 'Sign a PDF', text: 'Fill in a form, write on a page, and put your signature under it.', wide: true },
  { id: 'slim', name: 'Smaller PDF', text: 'For the ones that are too large to send. You say how much their pictures may lose.' },
  { id: 'qr', name: 'QR code', text: 'Make one out of a link, a Wi-Fi or some words, or see what is in one.' },
  { id: 'post', name: 'Tube post', text: 'A note that can be read once, or files straight from one device to another. Whoever has the code can open it.' },
  { id: 'scan', name: 'Words from a picture', text: 'Photographs and scans of pages go in, and what is written on them comes out. It shows you where it is not sure.', wide: true },
  { id: 'trunk', name: 'Trunk', text: 'It takes what I keep in here from one of my devices to the next. It only opens for me.' },
  { id: 'drawer', name: 'Developer’s drawers', text: 'Small things for people who write programs: JSON, what is different between two texts, Base64, fingerprints and Unix time.', wide: true },
  { id: 'recorder', name: 'Recorder', text: 'Record the screen, the camera, or only your voice. You see or hear it before you save it.', wide: true },
] as const satisfies Tool[];

export type ToolId = (typeof tools)[number]['id'];

/** These are there to send something. The pages of all the others promise that they don't. */
export const SENDS: readonly string[] = ['post', 'trunk'] satisfies ToolId[];
/** What a tool is for, for whoever only sees a link to it and does not know yet how things are done in here. */
export const about = ({ id, text }: Tool): string => (SENDS.includes(id) ? text : `${text} It works in your browser, and nothing leaves your computer.`);
