/**
 * Everybody the house asks for something. Three things go by this list:
 * - the house rules in the library show it to whoever wants to know,
 * - every page tells the browser to let nobody else through, see `src/lib/guard.ts`,
 * - once a day somebody looks whether they all still answer, see `test/live`.
 *
 * So whatever needs somebody new begins here. Before that, it does not get through to them.
 */
export interface Neighbour {
  name: string;
  /** Where to read more about them. */
  link: string;
  /** What they know. */
  what: string;
  /** Where they get asked. */
  room: 'workshop' | 'finance' | 'music' | 'planetarium' | 'reading';
  /** Only when somebody does this, and not as soon as they come in. It goes on after "when you …". */
  only?: string;
  /** Their addresses: for answers, for pictures, for sounds, for scripts, and for a window of theirs in one of our pages. */
  answers?: string[];
  pictures?: string[];
  sounds?: string[];
  scripts?: string[];
  windows?: string[];
  /** Who tells a device what its address looks like from outside, so that another one can find it. */
  finds?: string[];
}

export const neighbours: Neighbour[] = [
  {
    name: 'Cloudflare',
    link: 'https://developers.cloudflare.com/realtime/turn/',
    what: 'Tells two devices how to find each other, and nothing about what they want to send',
    room: 'workshop',
    only: 'send files straight to another device',
    finds: ['stun:stun.cloudflare.com:3478'],
  },
  {
    name: 'Binance',
    link: 'https://www.binance.com',
    what: 'What shares, gold and silver cost this second',
    room: 'finance',
    answers: ['https://fapi.binance.com', 'https://api.binance.com'],
  },
  {
    name: 'Coinbase',
    link: 'https://www.coinbase.com',
    what: 'What a bitcoin costs this second',
    room: 'finance',
    answers: ['https://api.coinbase.com', 'https://api.exchange.coinbase.com', 'wss://ws-feed.exchange.coinbase.com'],
  },
  { name: 'Gold-API.com', link: 'https://gold-api.com', what: 'What gold and silver cost', room: 'finance', answers: ['https://api.gold-api.com'] },
  { name: 'Frankfurter', link: 'https://frankfurter.dev', what: 'What a dollar is in euros and pounds', room: 'finance', answers: ['https://api.frankfurter.dev'] },
  { name: 'Bitview', link: 'https://bitview.space', what: 'The whole history of bitcoin', room: 'finance', answers: ['https://bitview.space'] },
  { name: 'mempool.space', link: 'https://mempool.space', what: 'The newest block of bitcoin, and what a payment costs', room: 'finance', answers: ['https://mempool.space'] },
  {
    name: 'TradingView',
    link: 'https://www.tradingview.com/privacy-policy/',
    what: 'Charts, and prices from the stock exchanges, in windows of its own',
    room: 'finance',
    only: 'open the shares or the markets',
    // It would also like to tell somebody who has looked at what. Nobody here lets it.
    pictures: ['https://s3-symbol-logo.tradingview.com'],
    scripts: ['https://widgets.tradingview-widget.com'],
    windows: ['https://widgets.tradingview-widget.com'],
  },
  { name: 'Spaceflight News', link: 'https://spaceflightnewsapi.net', what: 'What is new in space', room: 'planetarium', answers: ['https://api.spaceflightnewsapi.net'] },
  { name: 'The Space Devs', link: 'https://thespacedevs.com', what: 'What flies next, and who is up there', room: 'planetarium', answers: ['https://ll.thespacedevs.com'] },
  { name: 'CelesTrak', link: 'https://celestrak.org', what: 'The paths of satellites', room: 'planetarium', answers: ['https://celestrak.org'] },
  { name: 'Where the ISS at?', link: 'https://wheretheiss.at', what: 'The path of the space station, if CelesTrak does not answer', room: 'planetarium', answers: ['https://api.wheretheiss.at'] },
  {
    name: 'YouTube',
    link: 'https://policies.google.com/privacy',
    what: 'Films and music, in its own player',
    room: 'music',
    only: 'put on something from there, or watch a film in the planetarium or in the vault',
    scripts: ['https://www.youtube.com'],
    windows: ['https://www.youtube-nocookie.com'],
  },
  {
    name: 'The Internet Archive',
    link: 'https://archive.org/about/terms',
    what: 'Recordings of people who read books aloud',
    room: 'reading',
    only: 'let a person read to you',
    sounds: ['https://archive.org', 'https://*.archive.org'],
  },
];
