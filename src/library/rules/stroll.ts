/** What a walk through the house was like, in numbers that somebody can tell me. */

/** One way from one place to the next: where it went, how long each picture took to come, and how long the doors took to open, in milliseconds. */
export interface Leg {
  to: string;
  took: readonly number[];
  waited: number;
}
/** All of it: the legs, and how long the screen itself takes from one picture to the next. */
export interface Walk {
  legs: readonly Leg[];
  beat: number;
}
export interface Stroll {
  /** How many pictures a second there were, and how many there could have been. */
  rate: number;
  screen: number;
  /** How many there were in all, and how many came so late that the screen showed the one before twice. */
  all: number;
  late: number;
  /** The longest anybody had to wait for one, in seconds, and where they were going. */
  longest: number;
  to: string;
  /** How long they stood in front of doors, because the rooms behind them were not there yet. In seconds. */
  doors: number;
}
/** Where all of that happened. */
export interface Machine {
  /** How long it took until the house was open, in seconds, and how much had to be sent for it, in bytes. Null when the browser does not say. */
  open: number | null;
  sent: number | null;
  /** The window, how many dots the screen has to every pixel of it, and how many of them the house draws. */
  wide: number;
  high: number;
  dots: number;
  drawn: number;
  /** On the way it only draws half of them, to keep up. */
  halved: boolean;
  graphics: string;
  browser: string;
}

/** What screens usually do in a second. A clock in a browser is never quite exact, and some are a millisecond off on purpose. */
const USUAL = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 240];
/** Between two pictures it always takes a little more or less. Half a picture late is late. */
const LATE = 1.5;

export function screenOf(beat: number): number {
  const rate = 1000 / beat;
  const near = USUAL.reduce((a, b) => (Math.abs(b - rate) < Math.abs(a - rate) ? b : a));
  return Math.abs(near - rate) / near < 0.08 ? near : Math.round(rate);
}

/** Nothing, if there was nothing to count. */
export function strollOf({ legs, beat }: Walk): Stroll | null {
  const all = legs.flatMap((leg) => leg.took);
  const long = all.reduce((sum, ms) => sum + ms, 0);
  if (!all.length || !long) return null;
  const longest = Math.max(...all);
  const screen = screenOf(beat || long / all.length);
  return {
    // It cannot show more than it can show.
    rate: Math.min(screen, Math.round((1000 * all.length) / long)),
    screen,
    all: all.length,
    late: all.filter((ms) => ms > (1000 / screen) * LATE).length,
    longest: longest / 1000,
    to: legs.find((leg) => leg.took.includes(longest))!.to,
    doors: legs.reduce((sum, leg) => sum + leg.waited, 0) / 1000,
  };
}

/** What that means, for somebody who does not think in numbers. */
export function verdict(it: Stroll | null, gaveUp = false): string {
  if (gaveUp) return 'Too slow to show the way. So from now on, the house closes your eyes for you while you walk.';
  if (!it) return 'There was nothing to count.';
  const { rate, screen, longest, late, all } = it;
  if (rate >= screen * 0.95 && late <= all / 50 && longest < 0.1) return 'As smooth as this screen can be.';
  if (rate >= Math.min(screen * 0.8, 50)) return 'Smooth, with a hitch here and there.';
  if (rate >= 24) return 'It moves, but a good eye sees every step.';
  return 'That is not a walk, that is a pile of photographs.';
}

/** One digit is enough for a second, unless it is a short one. */
export const seconds = (s: number): string => `${s.toFixed(s < 0.95 ? 2 : 1)} s`;

/** The name of a graphics card, without everything that is only there for programs. */
export const graphicsOf = (name: string): string =>
  (/^ANGLE \([^,]+, (.+), [^,]+\)$/.exec(name)?.[1] ?? name)
    .replace('ANGLE Metal Renderer: ', '')
    .replace(/\((?:TM|R)\)| \(0x[\da-f]+\)/gi, '')
    .replace(/ (?:Direct3D|OpenGL|vs_).*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Which browser this is, and on what. Browsers pretend to be each other, so the order matters. */
export function browserOf(agent: string): string {
  const [, name, version] = ([
    [/(?:Edg|EdgA|EdgiOS)\/(\d+)/, 'Edge'], [/(?:FxiOS|Firefox)\/(\d+)/, 'Firefox'], [/SamsungBrowser\/(\d+)/, 'Samsung Internet'], [/(?:OPR|OPT)\/(\d+)/, 'Opera'],
    [/(?:CriOS|Chrome)\/(\d+)/, 'Chrome'], [/Version\/(\d+(?:\.\d+)?)[\d.]* .*Safari/, 'Safari'],
  ] as const).map(([is, name]) => [is, name, is.exec(agent)?.[1]] as const).find(([, , version]) => version) ?? [null, 'Some browser', ''];
  const on = /iPhone/.test(agent) ? 'an iPhone' : /iPad/.test(agent) ? 'an iPad' : /Android/.test(agent) ? 'Android' : /Mac OS X/.test(agent) ? 'a Mac' : /Windows/.test(agent) ? 'Windows' : /Linux|X11/.test(agent) ? 'Linux' : '';
  return [name, version, on && `on ${on}`].filter(Boolean).join(' ');
}

const large = (bytes: number): string => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1000)} KB`);
const round = (n: number): string => String(Number(n.toFixed(2)));

/** All of it, line by line: what it is, and how much. */
export function linesOf(on: Machine, it: Stroll | null): [what: string, much: string][] {
  const sent = on.sent === null ? '' : on.sent < 20_000 ? ', and everything was still here from last time' : `, and ${large(on.sent)} had to be sent for it`;
  return [
    ...(it ? [
      ['Pictures a second', `${it.rate} of ${it.screen}`],
      ['Too late', `${it.late} of ${it.all}`],
      ['The longest wait', `${seconds(it.longest)}, on the way to ${it.to}`],
      ['In front of doors', `${seconds(it.doors)} in all`],
    ] as [string, string][] : []),
    ...(on.open === null ? [] : [['Open', `after ${seconds(on.open)}${sent}`] as [string, string]]),
    ['Window', `${on.wide} by ${on.high}, with ${round(on.dots)} ${on.dots === 1 ? 'dot' : 'dots'} to a pixel${on.drawn < on.dots - 0.01 ? `, and ${round(on.drawn)} of them drawn` : ''}${on.halved ? '. On the way only half of them, to keep up' : ''}`],
    ['Graphics', on.graphics],
    ['Browser', on.browser],
  ];
}

/** The same as a message to somebody. */
export const textOf = (lines: readonly (readonly [string, string])[], day: Date): string =>
  [`How the house runs, ${day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, ...lines.map(([what, much]) => `${what}: ${much}`)].join('\n');
