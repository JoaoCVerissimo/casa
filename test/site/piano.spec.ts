import type { Page } from '@playwright/test';
import { hear, level, listen, note, part } from './ear';
import { tone } from './files';
import { expect, land, settled, test } from './kit';
import { puts, state } from './turntable';

const piano = (page: Page) => page.locator('[data-music=piano]');
const says = (page: Page) => piano(page).locator('.dock .says');
const press = (page: Page, name: string) => piano(page).getByRole('button', { name, exact: true }).click();
const keys = (page: Page) => piano(page).locator('.keys');
/** Plays one after the other on the keyboard of the computer, by where the keys are. */
const types = async (page: Page, ...codes: string[]) => {
  for (const code of codes) await page.keyboard.press(code, { delay: 15 });
};
const open = async (visit: (path: string, ways?: { hash?: string }) => Promise<Page>, hash = '') => {
  const page = await visit('music/piano/', { hash });
  await expect(piano(page).locator('.tabs')).toBeVisible();
  return page;
};

test('the first lesson waits for the right key, and says where it is', { tag: '@core' }, async ({ visit }) => {
  const page = await open(visit);
  await piano(page).getByRole('link', { name: '1. Sitting down' }).click();
  await expect(says(page)).toHaveText('It begins with C, finger 1.');
  // The next key has a mark with the number of the finger on it.
  await expect(keys(page).locator('.next')).toHaveAttribute('aria-label', 'C 4');
  await expect(keys(page).locator('.next i')).toHaveText('1');
  await press(page, 'Begin');
  await types(page, 'KeyW');
  await expect(says(page)).toHaveText('That was D. C is the next white key to the left.');
  await types(page, 'KeyQ');
  await expect(says(page)).toHaveText('D, finger 2.');
  await types(page, 'KeyW', 'KeyE', 'KeyR', 'KeyT');
  await expect(piano(page).locator('.result')).toContainText('You got to the end. Bar 1 took more than one try.');
  await expect(piano(page).locator('.notes .right')).toHaveCount(5);
  // And on it goes, until the lesson is over and the next one is offered.
  await press(page, 'The next exercise');
  await press(page, 'Begin');
  await types(page, 'KeyT', 'KeyR', 'KeyE', 'KeyW', 'KeyQ');
  await expect(piano(page).locator('.result')).toContainText('All of it, and not one wrong key.');
  await press(page, 'The next exercise');
  await press(page, 'Begin');
  await types(page, 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB');
  await piano(page).getByRole('link', { name: 'On to lesson 2' }).click();
  await expect(piano(page).getByRole('heading', { name: '2. Finding the notes' })).toBeVisible();
  // It is still known the next time.
  await piano(page).getByRole('link', { name: 'All lessons' }).click();
  await expect(piano(page).getByRole('link', { name: '1. Sitting down done' })).toBeVisible();
  await expect(piano(page).getByRole('link', { name: /^2\. Finding the notes go on here$/ })).toBeVisible();
});

test('every lesson and every piece has an address, and something to play', async ({ visit }) => {
  const page = await open(visit);
  const all: string[] = [];
  for (const tab of ['Lessons', 'Pieces']) {
    await piano(page).getByRole('link', { name: tab, exact: true }).click();
    await expect(piano(page).locator('.list a').first()).toBeVisible();
    all.push(...(await piano(page).locator('.list a').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).hash))));
  }
  expect(all.length).toBeGreaterThan(20);
  for (const hash of all) {
    await page.evaluate((hash) => (location.hash = hash), hash);
    await expect(piano(page).locator('.notes')).toBeVisible();
    await expect(says(page)).toHaveText(/^It begins with /);
    await expect(keys(page).locator('.next').first()).toBeVisible();
    // Nothing on the page is wider than the page.
    expect(await piano(page).locator('.place, .sheet').evaluateAll((all) => all.map((it) => it.scrollWidth - it.clientWidth).filter((by) => by > 1))).toEqual([]);
  }
});

/** Presses whatever is wanted, so many milliseconds after it is time for it. Gives back how to stop that. */
const plays = (page: Page, late: number) => page.evaluateHandle((late) => {
  const light = document.querySelector('[data-music=piano] .notes .now')!;
  const codes: Record<string, string> = { 60: 'KeyQ', 62: 'KeyW', 64: 'KeyE' };
  let next = '';
  const look = () => {
    const due = next;
    next = document.querySelector<HTMLElement>('[data-music=piano] .keys .next')?.dataset.key ?? '';
    if (!due || (light as SVGElement).style.display === 'none') return;
    setTimeout(() => {
      for (const type of ['keydown', 'keyup']) document.dispatchEvent(new KeyboardEvent(type, { code: codes[due]!, bubbles: true }));
    }, late);
  };
  next = document.querySelector<HTMLElement>('[data-music=piano] .keys .next')!.dataset.key!;
  const watch = new MutationObserver(look);
  watch.observe(light, { attributes: true, attributeFilter: ['x'] });
  return watch;
}, late);

test('with the beat, it says whether somebody was in time', async ({ visit }) => {
  test.slow();
  const page = await open(visit, 'how-long');
  await expect(piano(page).getByRole('radio', { name: 'With the beat' })).toBeChecked();
  await piano(page).getByLabel(/^Speed/).fill('1.3');
  await press(page, 'Begin');
  const first = await plays(page, 0);
  await expect(says(page)).toHaveText('Two');
  await expect(piano(page).locator('.result')).toContainText('All 7 notes, and all of them in time.', { timeout: 20_000 });
  await first.evaluate((watch) => watch.disconnect());
  await press(page, 'Begin');
  const second = await plays(page, 200);
  await expect(piano(page).locator('.result')).toContainText('You came after the beat', { timeout: 20_000 });
  // Whoever does nothing gets no praise.
  await second.evaluate((watch) => watch.disconnect());
  await press(page, 'Begin');
  await expect(piano(page).locator('.result')).toContainText('I did not hear any of the notes.', { timeout: 20_000 });
});

test('nobody is late because the loudspeakers took their time', async ({ visit, page }) => {
  // In Firefox, and on a slow computer, the clock of the sound stands still for a while before it begins.
  await page.addInitScript(() => {
    const { get } = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')!;
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { return Math.max(0, (get!.call(this) as number) - 1.5); } });
  });
  await open(visit, 'how-long');
  await piano(page).getByLabel(/^Speed/).fill('1.3');
  await press(page, 'Begin');
  await plays(page, 0);
  await expect(piano(page).locator('.result')).toContainText('All 7 notes, and all of them in time.', { timeout: 25_000 });
});

test('a piece can be taken apart: one hand, a few bars, over and over', async ({ visit }) => {
  const page = await open(visit, 'hot-cross-buns');
  await piano(page).getByRole('radio', { name: 'Right' }).check();
  await piano(page).getByLabel('to bar').selectOption('1');
  await expect(says(page)).toHaveText('It begins with E, finger 3.');
  await piano(page).getByLabel('Over and over').check();
  await press(page, 'Begin');
  await types(page, 'KeyE', 'KeyW', 'KeyQ');
  // The house plays the other hand in the meantime.
  await expect(keys(page).locator('[data-key="48"]')).toHaveAttribute('data-by', 'house');
  await types(page, 'KeyE', 'KeyE', 'KeyW', 'KeyQ');
  await expect(piano(page).locator('.result')).toContainText('You got to the end.');
  await expect(says(page)).toHaveText('E, finger 3.');
  await types(page, 'KeyE', 'KeyW', 'KeyQ', 'KeyE', 'KeyW', 'KeyQ');
  await expect(piano(page).locator('.result')).toContainText('All of it, and not one wrong key.');
  await press(page, 'Stop');
  await expect(says(page)).toHaveText('Stopped. Begin again whenever you like.');
  await piano(page).getByRole('link', { name: 'Pieces', exact: true }).click();
  await expect(piano(page).getByRole('link', { name: /Hot Cross Buns/ })).toContainText('begun');
});

test('notes can be called dó ré mi, and everything can be read aloud', async ({ visit }) => {
  const page = await open(visit, 'five-fingers');
  await piano(page).getByText('How you like it').click();
  await piano(page).getByRole('radio', { name: 'dó ré mi' }).check();
  await expect(says(page)).toHaveText('It begins with dó, finger 1.');
  await expect(piano(page).getByText('The thumb on the dó in the middle')).toBeVisible();
  await piano(page).getByText('The notes in words').click();
  await expect(piano(page).getByText('Right hand: dó with 1, one beat; ré with 2, one beat; mi with 3, one beat; ré with 2, one beat.')).toBeVisible();
  // With the arrows and Enter it can be played without knowing where which letter is.
  await press(page, 'Begin');
  await keys(page).getByRole('button', { name: 'dó 4', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(says(page)).toHaveText('Ré, finger 2.');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(says(page)).toHaveText('Mi, finger 3.');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('every hand gets a keyboard of its own, and ten fingers can play at once', async ({ visit, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chrome lets a test have more than one finger');
    const page = await open(visit, 'minuet-in-g');
    await expect(keys(page)).toHaveCount(2);
    await settled(page);
    // A finger needs room.
    for (const wide of await keys(page).locator('.white').evaluateAll((all) => all.map((it) => it.getBoundingClientRect().width))) expect(wide).toBeGreaterThan(26);
    await press(page, 'Begin');
    const points = await keys(page).locator('.next').evaluateAll((all) => all.map((it, id) => {
      const { left, width, bottom } = it.getBoundingClientRect();
      return { x: left + width / 2, y: bottom - 8, id };
    }));
    expect(points).toHaveLength(4);
    const hand = await page.context().newCDPSession(page);
    await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
    await expect(keys(page).locator('.down')).toHaveCount(4);
    await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(keys(page).locator('.down')).toHaveCount(0);
    await expect(says(page)).toHaveText('Right hand G, finger 1.');
  });
});

test.describe('in the room', () => {
  test.use({ drawn: true });
  test('the keys of the grand piano can be played as well, and go down', async ({ visit }) => {
    const page = await open(visit, 'play');
    await land(page, 'music/piano');
    const layer = piano(page).locator('.touch');
    /** Somewhere on the keys, where the mouse becomes a hand. */
    const spot = await layer.evaluate((layer: HTMLElement) => {
      const all: { x: number; y: number }[] = [];
      for (let y = 5; y < innerHeight; y += 4) for (let x = 20; x < innerWidth * 0.4; x += 12) {
        layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse' }));
        if (layer.style.cursor === 'pointer') all.push({ x, y });
      }
      return all[Math.floor(all.length * 0.9)];
    });
    expect(spot).toBeTruthy();
    await page.mouse.move(spot!.x, spot!.y);
    await page.mouse.down();
    await expect(says(page)).toHaveText(/^[A-G]♯?\d$/);
    await page.mouse.up();
  });
});

test('a piano on a cable is only looked for when somebody asks, and let go of afterwards', async ({ visit, page }) => {
  await page.addInitScript(() => {
    const input = { name: 'A made up piano', state: 'connected', onmidimessage: null as ((e: unknown) => void) | null, closed: false, close: async () => void (input.closed = true) };
    Object.assign(window, { made: { asked: 0, input } });
    Object.defineProperty(Navigator.prototype, 'requestMIDIAccess', { configurable: true, value: async () => {
      (window as unknown as { made: { asked: number } }).made.asked++;
      return { inputs: new Map([['a', input]]), onstatechange: null };
    } });
  });
  type Made = { made: { asked: number; input: { onmidimessage: ((e: unknown) => void) | null; closed: boolean } } };
  const send = (...data: number[]) => page.evaluate((data) => (window as unknown as Made).made.input.onmidimessage!({ data: new Uint8Array(data), timeStamp: performance.now() }), data);
  await open(visit, 'the-pedal');
  await press(page, 'Begin');
  expect(await page.evaluate(() => (window as unknown as Made).made.asked)).toBe(0);
  await press(page, 'Stop');
  await piano(page).getByText('You have a real piano').click();
  await press(page, 'Connect it with a cable');
  await expect(piano(page).getByText('Connected: A made up piano. Play something.')).toBeVisible();
  await press(page, 'Begin');
  for (const key of [48, 52, 55]) await send(0x90, key, 80);
  await expect(says(page)).toHaveText('C, F and A, fingers 5, 2 and 1.');
  for (const key of [48, 52, 55]) await send(0x80, key, 0);
  await send(0xb0, 64, 127);
  await expect(piano(page).getByRole('button', { name: 'Pedal' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await land(page, 'music');
  expect(await page.evaluate(() => (window as unknown as Made).made.input)).toMatchObject({ closed: true, onmidimessage: null });
});

test('a browser that knows nothing of cables says so', async ({ visit, page }) => {
  await page.addInitScript(() => delete (Navigator.prototype as { requestMIDIAccess?: unknown }).requestMIDIAccess);
  await open(visit, 'play');
  await piano(page).getByText('You have a real piano').click();
  await expect(piano(page).getByText('this browser cannot do that')).toBeVisible();
  await expect(piano(page).getByRole('button', { name: 'Connect it with a cable' })).toHaveCount(0);
});

test('a record stops when somebody begins with a piece', async ({ visit }) => {
  const page = await visit('music/records/');
  await puts(page, tone('a.wav', { seconds: 90, loud: 0.3 }));
  await expect.poll(async () => (await state(page)).playing).toBe(true);
  await page.evaluate(() => window.casa.go('music/piano'));
  await land(page, 'music/piano');
  await piano(page).getByRole('link', { name: '1. Sitting down' }).click();
  await press(page, 'Begin');
  await expect.poll(async () => (await state(page)).playing).toBe(false);
});

test('whoever only plays the piano does not get a record player built for it', async ({ visit, page }) => {
  await page.addInitScript(() => {
    const made = { many: 0 };
    Object.assign(window, { made });
    window.AudioContext = class extends AudioContext {
      constructor(how?: AudioContextOptions) {
        super(how);
        made.many++;
      }
    };
  });
  await open(visit, 'sitting-down');
  await press(page, 'Begin');
  await types(page, 'KeyQ');
  await expect(says(page)).toHaveText('D, finger 2.');
  expect(await page.evaluate(() => (window as unknown as { made: { many: number } }).made.many)).toBe(1);
});

test('the microphone hears which note was played, and is off again afterwards', async ({ visit, page }) => {
  // No real one is ever opened: this one only hears what the test plays into it.
  await page.addInitScript(() => {
    const made = { asked: 0, stream: null as MediaStream | null, play: (_: number) => {} };
    // An iPhone has to be told what the sound is for. Whoever has said it is only for playing gets no microphone.
    const session = { type: 'playback' };
    Object.assign(window, { made, session });
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: session });
    // On the prototype, because Safari may forget what somebody has written onto `navigator.mediaDevices` itself.
    MediaDevices.prototype.getUserMedia = async () => {
      made.asked++;
      if (session.type !== 'play-and-record') throw new DOMException('AudioSession category is not compatible with audio capture.', 'InvalidStateError');
      const air = new AudioContext();
      const out = new MediaStreamAudioDestinationNode(air);
      made.play = (hz) => {
        for (const n of [1, 2, 3, 4, 5]) {
          const string = new OscillatorNode(air, { frequency: hz * n });
          const loud = new GainNode(air, { gain: 0 });
          loud.gain.setValueAtTime(0, air.currentTime);
          loud.gain.linearRampToValueAtTime(0.3 / n, air.currentTime + 0.004);
          loud.gain.setTargetAtTime(0, air.currentTime + 0.004, 0.25);
          string.connect(loud).connect(out);
          string.start();
          string.stop(air.currentTime + 1.5);
        }
      };
      return (made.stream = out.stream);
    };
  });
  type Made = { made: { asked: number; stream: MediaStream; play(hz: number): void } };
  const play = (hz: number) => page.evaluate((hz) => (window as unknown as Made).made.play(hz), hz);
  await open(visit, 'sitting-down');
  await piano(page).getByText('You have a real piano').click();
  expect(await page.evaluate(() => (window as unknown as Made).made.asked)).toBe(0);
  await press(page, 'Listen with the microphone');
  await expect(piano(page).getByText('I am listening.')).toBeVisible();
  await press(page, 'Begin');
  await play(261.63);
  await expect(says(page)).toHaveText('D, finger 2.');
  // Nobody plays the next one before they have read which one it is. The one before has faded by then.
  await page.waitForTimeout(700);
  await play(329.63);
  await expect(says(page)).toHaveText('That was E. D is the next white key to the left.');
  await page.waitForTimeout(700);
  await play(293.66);
  await expect(says(page)).toHaveText('E, finger 3.');
  await page.keyboard.press('Escape');
  await land(page, 'music');
  expect(await page.evaluate(() => (window as unknown as Made).made.stream.getTracks().map((t) => t.readyState))).toEqual(['ended']);
  expect(await page.evaluate(() => (window as unknown as { session: { type: string } }).session.type)).toBe('playback');
});

test.describe('what comes out of the piano', { tag: '@heard' }, () => {
  test.beforeEach(({ page }) => listen(page));

  test('is the note of the key, which ends with the key, unless the pedal is down', async ({ visit }) => {
    const page = await open(visit, 'play');
    // The strings get built on the side. This one is there first.
    await page.keyboard.press('KeyQ', { delay: 100 });
    await page.waitForTimeout(3000);
    for (const [code, hz] of [['KeyQ', 261.63], ['KeyY', 440], ['KeyB', 196]] as const) {
      const it = await hear(page, 0.9, () => page.keyboard.press(code, { delay: 700 }));
      expect(Math.abs(note(it, 150, 1000) / hz - 1), code).toBeLessThan(0.006);
      expect(level(it)).toBeGreaterThan(-45);
      await page.waitForTimeout(700);
      expect(level(await hear(page, 0.4))).toBeLessThan(level(it) - 30);
    }
    await page.keyboard.down('Space');
    await page.keyboard.press('KeyQ', { delay: 100 });
    await page.waitForTimeout(600);
    const held = level(await hear(page, 0.4));
    await page.keyboard.up('Space');
    await page.waitForTimeout(700);
    expect(level(await hear(page, 0.4))).toBeLessThan(held - 25);
  });

  test('is nothing at all without sound, and a piece if the house plays it', async ({ visit }) => {
    const page = await open(visit, 'ode-to-joy');
    await page.waitForTimeout(2000);
    await piano(page).getByLabel(/^Speed/).fill('1');
    const it = await hear(page, 3, () => press(page, 'Hear it first'));
    expect(it.data.length / it.rate).toBeGreaterThan(2.9);
    expect(level(it)).toBeGreaterThan(-45);
    // It begins with an E, and the F comes after two of them: 1.2 seconds later.
    expect(Math.abs(note(part(it, 1.6, 1.9), 300, 500) / 349.23 - 1)).toBeLessThan(0.03);
    await piano(page).getByText('How you like it').click();
    await piano(page).getByLabel('Sound', { exact: true }).uncheck();
    await page.waitForTimeout(600);
    expect(level(await hear(page, 0.5))).toBeLessThan(-80);
  });
});
