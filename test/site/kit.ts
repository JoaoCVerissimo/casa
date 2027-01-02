import { expect, test as plain, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { letIn } from '../door';
import { onlyAsks, REAL } from './house';

export { expect };

/** What other people's servers answer, by the name of the server. No test ever asks a real one. */
export type Answers = Record<string, (url: URL) => unknown>;
/** An answer that is not data, but a page or a script. */
export class Text {
  constructor(readonly type: 'text/html' | 'text/javascript' | 'text/plain', readonly body: string) {}
}

export interface Ways {
  /** The moment it is in the house. A spring afternoon, unless somebody wants something else. */
  at?: string;
  answers?: Answers;
  /** What comes after the `#`. */
  hash?: string;
  /** What the browser may complain about, because the test wants something to go wrong. */
  fine?: RegExp;
}

type Visit = (path?: string, ways?: Ways) => Promise<Page>;

interface Kit {
  /** Goes to a page of the house, and waits until there is something to do there. */
  visit: Visit;
  /** The same for somebody else, on a computer of their own. */
  friend: Visit;
  /** Everything that went wrong on the way. A test only passes when nothing did. */
  wrong: string[];
  /**
   * Whether the rooms get drawn. Without a graphics card that takes most of the time, and most tests never look at a room.
   * So there somebody has to ask for it: `test.use({ drawn: true })`.
   */
  drawn: boolean;
  /** Nobody wants to hear the tests. */
  hush: void;
}

/** Everything is ready to be drawn, and then it is not. */
function blind(): void {
  for (const draw of ['drawElements', 'drawElementsInstanced', 'drawArrays', 'drawArraysInstanced'] as const) WebGL2RenderingContext.prototype[draw] = () => {};
}

/** Turns the loudspeakers down, but only behind everything the page does itself. */
function hush(): void {
  const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode, output?: number, input?: number) => AudioNode;
  const knobs = new WeakMap<BaseAudioContext, GainNode>();
  AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode | AudioParam, ...more: number[]) {
    if (!(to instanceof AudioDestinationNode && this.context instanceof AudioContext)) return connect.call(this, to as AudioNode, ...more);
    if (!knobs.has(this.context)) {
      const knob = new GainNode(this.context, { gain: 0 });
      connect.call(knob, to);
      knobs.set(this.context, knob);
    }
    connect.call(this, knobs.get(this.context)!);
    return to;
  } as typeof AudioNode.prototype.connect;
  const { play } = HTMLMediaElement.prototype;
  HTMLMediaElement.prototype.play = function () {
    this.muted = true;
    return play.call(this);
  };
  if ('SpeechSynthesis' in window) SpeechSynthesis.prototype.speak = () => {};
}

/** What browsers say that does no harm. */
const REMARKS = new RegExp([
  // Reading a picture back for a test makes the graphics card wait, and the ear is of an old kind. Chrome says so.
  'GPU stall', 'GL Driver', 'ScriptProcessorNode',
  // Safari and Firefox look once, a few seconds after the page is there, whether everything that has been sent for is in use by then.
  'was preloaded using link preload', 'preloaded with link preload was not used',
  // Three.js makes room for the smaller versions of a picture before there is a picture, and Firefox would like to know why. And it says that every graphics card has its own way of softening a shadow.
  // It gives up after 32 of these. All of them were looked at until then, one by one.
  'incurring lazy initialization', 'Depth texture comparison requests', 'After reporting 32, no further warnings',
  // Firefox does not know everything that YouTube's player may be allowed to do, and wonders about whoever is only there to send somebody on.
  'Skipping unsupported feature name', 'classified as a bounce tracker',
  // What goes on inside Firefox when a test hands it a file, or takes one.
  'execution of microtasks on this page was reordered', 'chrome://juggler/',
  // Firefox would rather have nobody ask how a phone is held. But there is nothing else to ask, and without it there is no sky behind a phone.
  'Use of the orientation sensor is deprecated',
  // PDF.js writes down every font as regular, bold ones as well. Firefox puts that right, and mentions it.
  'OS/2: Adjusting head\\.macStyle \\(regular\\) to match fsSelection',
  // Mediabunny listens to what a browser has written, to find out how late the sound begins in it. Safari writes a FLAC and cannot read it, but that one always begins on time.
  "Couldn't detect the encoder priming delay for flac",
].join('|'));

/** What browsers say when somebody does not answer. In a few tests that is the idea. */
export const SILENCE = /ERR_FAILED|CORS request did not succeed|Module source URI is not allowed|Loading failed for the/;

/** GitHub's computers have no graphics card, and only two processors for everything. There it takes longer until somebody is anywhere. */
export const PATIENT = process.env.CI ? 4 : 1;

export const test = plain.extend<Kit>({
  drawn: [!process.env.CI, { option: true }],
  hush: [
    async ({ context, browserName, drawn }, use, info) => {
      // Chrome keeps quiet by itself when it has no window. The others would play everything out loud.
      if (browserName !== 'chromium') await context.addInitScript(hush);
      if (!drawn) await context.addInitScript(blind);
      // Every single picture can take seconds there, and on a bad day twice as many.
      else if (process.env.CI) info.setTimeout(info.timeout * 3);
      await use();
    },
    { auto: true },
  ],
  wrong: async ({}, use) => {
    const wrong: string[] = [];
    await use(wrong);
    expect(wrong, 'what went wrong on the way').toEqual([]);
  },
  visit: async ({ page, context, baseURL, wrong }, use) => use(await guide(page, context, baseURL!, wrong)),
  friend: async ({ browser, browserName, baseURL, viewport, drawn, wrong }, use) => {
    const context = await browser.newContext({ baseURL: baseURL!, viewport, locale: 'en-GB', timezoneId: 'Europe/Lisbon' });
    if (browserName !== 'chromium') await context.addInitScript(hush);
    if (!drawn) await context.addInitScript(blind);
    await use(await guide(await context.newPage(), context, baseURL!, wrong));
    await context.close();
  },
});

/** Takes somebody through the house, and writes down whatever goes wrong. */
async function guide(page: Page, context: BrowserContext, baseURL: string, wrong: string[]): Promise<Visit> {
  const home = new URL(baseURL).origin;
  let answers: Answers = {};
  let fine: RegExp | undefined;
  page.on('pageerror', (e) => wrong.push(`error: ${e.message}`));
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !REMARKS.test(m.text()) && !fine?.test(m.text())) wrong.push(`${m.type()}: ${m.text()}`);
  });
  page.on('response', (r) => r.status() >= 400 && wrong.push(`${r.status()}: ${r.url()}`));
  await context.route((url) => url.origin !== home, async (route) => {
    const url = new URL(route.request().url());
    const answer = answers[url.host]?.(url);
    if (answer === undefined) wrong.push(`asked a stranger: ${url.href}`);
    if (answer === undefined || answer === null) return route.abort();
    const headers = { 'access-control-allow-origin': '*' };
    if (answer instanceof Text) return route.fulfill({ contentType: answer.type, body: answer.body, headers });
    return route.fulfill({ json: answer, headers });
  });
  // Whoever answers for others like this has Chrome keep nothing any more, so it would send for the picture in its tab at
  // every step. A round through the real house did that several times a second, and Vercel took it for an attack.
  await context.route(`${home}/favicon.svg`, (route) => route.fulfill({ path: 'public/favicon.svg', contentType: 'image/svg+xml' }));
  if (REAL) await onlyAsks(context);
  // Nobody picks up. A test that needs a live line lays one itself.
  await context.routeWebSocket(() => true, (line) => void line.close());
  return async (path = '', { at = '2026-03-21T15:00', answers: some = {}, hash = '', fine: may } = {}) => {
    answers = some;
    fine = may;
    letIn(await page.goto(`/${path}?at=${at}${hash && `#${hash}`}`));
    await expect(page.locator('.casa')).toHaveClass(/\bready\b/, { timeout: 30_000 * PATIENT });
    return page;
  };
}

/** Waits until somebody has arrived somewhere. */
export async function land(page: Page, id: string): Promise<void> {
  const casa = page.locator('.casa');
  await expect(casa).toHaveAttribute('data-here', id, { timeout: 15_000 * PATIENT });
  await expect(casa).not.toHaveAttribute('data-walking', /.*/, { timeout: 15_000 * PATIENT });
}

/**
 * Until the house has done what could wait. While something moves, each of those jobs waits for nine seconds at the most,
 * see `chores` in `casa.ts`. The library has three, and the cat may well walk the whole time.
 */
export const rested = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.casa['chores'].length), { timeout: 40_000 * PATIENT }).toBe(0);

/** Waits until nothing fades in or out any more. What goes on forever does not count, and neither does what only moves along while somebody scrolls. */
export const settled = (page: Page): Promise<void> => page.evaluate(async () => {
  // Whatever somebody has just asked for only begins with the next picture.
  for (let i = 0; i < 2; i++) await new Promise((go) => requestAnimationFrame(go));
  const moving = () => document.getAnimations().filter((a) => a.timeline === document.timeline && a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity);
  while (moving().length) await Promise.allSettled(moving().map((a) => a.finished));
});

/** On to the next thing that can be pressed. On a Mac, Safari passes by the links, unless somebody holds down Option as well. */
export const tab = (page: Page): Promise<void> => page.keyboard.press(process.platform === 'darwin' && page.context().browser()!.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');

/** Where somebody with a mouse would touch something in a room. */
const spotOf = (page: Page, id: string): Promise<{ x: number; y: number }> =>
  page.locator(`.here [data-spot="${id}"]`).evaluate((a: HTMLElement) => {
    const { x, y } = a.getBoundingClientRect();
    // Something may be in front of it. Then people touch the part that they see.
    const high = parseFloat(a.style.getPropertyValue('--h')) || 0;
    const free = [0, -0.38, 0.38].map((k) => y + high * k).find((y) => document.elementFromPoint(x, y)?.closest('.spot') === a);
    return { x, y: free ?? y };
  });
/** Touches it. */
export async function touch(page: Page, id: string): Promise<void> {
  const { x, y } = await spotOf(page, id);
  await page.mouse.click(x, y);
}
/** Only reaches for it, and stays there. */
export async function hold(page: Page, id: string): Promise<void> {
  const { x, y } = await spotOf(page, id);
  await page.mouse.move(x, y);
}

/**
 * Takes hold of something, and brings it somewhere else, about as fast as a hand does. A browser could do that in no
 * time at all, and then whatever goes on moving for a bit after somebody has let go flies much too far.
 */
export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, before?: () => Promise<unknown>): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
    await page.waitForTimeout(12);
  }
  await before?.();
  await page.mouse.up();
}

/** One finger, from one place to another. Only Chrome lends its fingers to a test. */
export async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const chrome = await page.context().newCDPSession(page);
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) => chrome.send('Input.dispatchTouchEvent', { type, touchPoints });
  await finger('touchStart', [from]);
  for (let i = 1; i <= 8; i++) {
    await finger('touchMove', [{ x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 }]);
    await page.waitForTimeout(16);
  }
  await finger('touchEnd', []);
  await chrome.detach();
  // For a moment, Chrome believes that the page is still gliding. Whoever taps on something then only wants it to stop.
  await page.waitForTimeout(600);
}

/** What the window shows. Without a graphics card, the first picture of a room can take half a minute. */
export const photo = (page: Page, how: Parameters<Page['screenshot']>[0] = {}): Promise<Buffer> => page.screenshot({ timeout: 30_000 * PATIENT, ...how });

/** The address, without the moment that the tests put into it. */
export const address = (page: Page): string => {
  const { pathname, hash } = new URL(page.url());
  return pathname + hash;
};

/** What a page saves while somebody does something. */
export async function saves(page: Page, act: () => Promise<unknown>, many = 1): Promise<{ name: string; path: string; data: Buffer }[]> {
  // On Linux, Safari's engine does not want any spaces in the name of a file.
  const name = (of: string) => (process.platform === 'linux' && page.context().browser()!.browserType().name() === 'webkit' ? of.replaceAll('_', ' ') : of);
  const all = new Promise<{ name: string; path: string; data: Buffer }[]>((done) => {
    const got: Promise<{ name: string; path: string; data: Buffer }>[] = [];
    page.on('download', (d) => {
      got.push(d.path().then((path) => ({ name: name(d.suggestedFilename()), path, data: readFileSync(path) })));
      if (got.length === many) void Promise.all(got).then(done);
    });
  });
  await act();
  return all;
}
