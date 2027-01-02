import type { Page } from '@playwright/test';
import { ALL_FORMATS, BufferSource, Input } from 'mediabunny';
import { film, pieces } from './files';
import { expect, land, PATIENT, saves, test } from './kit';

/**
 * The recorder in the workshop. It has a file of its own, because these browsers start with a camera and a screen that are
 * made up: a green picture with a clock in it. Nobody's real ones ever get switched on.
 *
 * The microphone is a tone that gets made here. Chrome has one of its own for tests, and on my Mac it never answers.
 * Safari's engine has nothing for tests at all, so there the picture is made here as well. In both cases only asking for
 * them is not the real thing. What records them is.
 */
test.use({
  launchOptions: [
    async ({ browserName, launchOptions }, use) => {
      const args = [...(launchOptions.args ?? []), ...(browserName === 'chromium' ? ['--use-fake-device-for-media-stream=display-media-type=monitor', '--use-fake-ui-for-media-stream'] : [])];
      const firefoxUserPrefs = { ...launchOptions.firefoxUserPrefs, 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true };
      await use({ ...launchOptions, args, ...(browserName === 'firefox' && { firefoxUserPrefs }) });
    },
    { scope: 'worker' },
  ],
});

const tool = (page: Page) => page.locator('[data-tool=recorder]');
const button = (page: Page, name: string) => tool(page).getByRole('button', { name, exact: true });

/** Writes down every track anybody gets, so that a test can ask whether it has been switched off again. */
function watched(made: boolean): void {
  const all: MediaStreamTrack[] = [];
  const asked: string[] = [];
  // In Firefox, a track only hears what the browser itself has to say, and nothing that a test makes up. So whoever wants to know when one ends gets told from here.
  const ears: [EventTarget, EventListener][] = [];
  const ends = (kind: string) => ears.filter(([track]) => (track as MediaStreamTrack).kind === kind).forEach(([track, ear]) => ear.call(track, new Event('ended')));
  const { addEventListener } = EventTarget.prototype;
  if (globalThis.MediaStreamTrack) MediaStreamTrack.prototype.addEventListener = function (this: MediaStreamTrack, type: string, ear: EventListener, how?: AddEventListenerOptions) {
    if (type === 'ended') ears.push([this, ear]);
    addEventListener.call(this, type, ear, how);
  } as typeof MediaStreamTrack.prototype.addEventListener;
  Object.assign(window, { tracks: all, asked, ends });
  // On the prototype, because Safari may forget what somebody has written onto `navigator.mediaDevices` itself.
  const media = globalThis.MediaDevices?.prototype;
  if (!media) return;
  const draw = (): MediaStreamTrack => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 });
    const g = canvas.getContext('2d')!;
    let n = 0;
    setInterval(() => {
      g.fillStyle = `hsl(${n++ * 9} 60% 50%)`;
      g.fillRect(0, 0, 640, 480);
    }, 40);
    return canvas.captureStream(25).getVideoTracks()[0]!;
  };
  const beep = async (): Promise<MediaStreamTrack> => {
    const context = new AudioContext();
    // A real microphone is switched on before anybody gets it. This one needs a moment, in Firefox up to two seconds.
    await Promise.race([context.resume(), new Promise((go) => setTimeout(go, 5000))]);
    const out = context.createMediaStreamDestination();
    const tone = new OscillatorNode(context, { frequency: 440 });
    tone.connect(new GainNode(context, { gain: 0.3 })).connect(out);
    tone.start();
    return out.stream.getAudioTracks()[0]!;
  };
  for (const name of ['getUserMedia', 'getDisplayMedia'] as const) {
    const real = media[name] as ((how?: MediaStreamConstraints) => Promise<MediaStream>) | undefined;
    if (!real) continue;
    media[name] = async (how?: MediaStreamConstraints) => {
      asked.push(name);
      const seen = name === 'getDisplayMedia' || how?.video;
      const picture = !seen ? [] : made ? [draw()] : (await real.call(navigator.mediaDevices, { ...how, audio: false })).getTracks();
      const stream = new MediaStream([...picture, ...(how?.audio ? [await beep()] : [])]);
      all.push(...stream.getTracks());
      return stream;
    };
  }
}
const tracks = (page: Page) => page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map((t) => `${t.kind} ${t.readyState}`));
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: string[] }).asked);

test.beforeEach(async ({ page, browserName }) => page.addInitScript(watched, browserName === 'webkit'));

/** Picks what to record, and does without the three seconds before it. */
async function pick(page: Page, what: string): Promise<void> {
  await tool(page).getByRole('radio', { name: what, exact: true }).check();
  await tool(page).getByRole('checkbox', { name: 'Count to three first' }).uncheck();
}
/** How long it says it is, without anybody reading it to its end. Null when it does not say. */
async function says(data: Buffer): Promise<number | null> {
  const input = new Input({ source: new BufferSource(new Uint8Array(data)), formats: ALL_FORMATS });
  return input.getDurationFromMetadata();
}
/** What the browser's own player makes of a recording on the sheet: how long it is, and where it is after winding it forward. */
const wound = (page: Page) => tool(page).locator('.takes :is(video, audio)').first().evaluate(async (it: HTMLMediaElement) => {
  if (it.readyState < 1) await new Promise((go) => it.addEventListener('loadedmetadata', go, { once: true }));
  const long = it.duration;
  it.currentTime = 1;
  await new Promise((go) => it.addEventListener('seeked', go, { once: true }));
  return { long, at: it.currentTime };
});

/** On a Mac it can. On GitHub's computers it has neither a camera nor anything to record with, and then the sheet only says so. */
const nothing = ({ browserName }: { browserName: string }) => browserName === 'webkit' && process.platform === 'linux';
const WHY = 'The Safari of the tests cannot record anything on Linux';

test.describe('the recorder', () => {
  test.skip(nothing, WHY);

  test('records the camera, shows it, and saves a film that knows how long it is', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('workshop/recorder/');
    const it = tool(page);
    await pick(page, 'The camera');
    // Nobody has pressed anything yet, so nobody has been asked.
    expect(await asked(page)).toEqual([]);
    await button(page, 'Record').click();
    await expect(it.locator('.on-air')).toHaveText(/^Recording/, { timeout: 15_000 * PATIENT });
    await expect(page).toHaveTitle(/^● Recorder/);
    await expect(it.getByLabel('What is being recorded')).toBeVisible();
    expect((await tracks(page)).sort()).toEqual(['audio live', 'video live']);
    await expect(it.locator('.since')).toHaveText('0:03', { timeout: 15_000 * PATIENT });
    await button(page, 'Stop').click();
    // Everything is off right away, and not only once the film is ready.
    expect((await tracks(page)).sort()).toEqual(['audio ended', 'video ended']);
    await expect(it.locator('.takes li')).toHaveCount(1, { timeout: 20_000 * PATIENT });
    await expect(page).toHaveTitle(/^Recorder/);
    await expect(it.locator('.on-air')).toBeHidden();
    const { long, at } = await wound(page);
    expect(long).toBeGreaterThan(2);
    expect(long).toBeLessThan(6 * PATIENT);
    expect(at).toBeCloseTo(1, 1);
    const [file] = await saves(page, () => button(page, 'Save').click());
    expect(file!.name).toMatch(/^Camera 2\d{3}-\d\d-\d\d at \d\d\.\d\d\.\d\d\.(mp4|webm)$/);
    await expect(it.locator('.takes')).toContainText('You have saved this one.');
    const made = await film(file!.data);
    expect(made.video!.width).toBeGreaterThan(300);
    expect(made.audio).toBeTruthy();
    expect(Math.abs((await says(file!.data))! - long)).toBeLessThan(0.3);
  });

  test('records only a voice, and a break is not in it', async ({ visit }) => {
    const page = await visit('workshop/recorder/');
    const it = tool(page);
    await pick(page, 'Only my voice');
    await button(page, 'Record').click();
    await expect(it.locator('.since')).toHaveText('0:02', { timeout: 15_000 * PATIENT });
    // There is nothing to see, but the microphone hears something.
    await expect(it.locator('.projected')).toBeHidden();
    await expect.poll(() => it.locator('.loudness i').evaluate((i: HTMLElement) => parseFloat(i.style.width)), { timeout: 10_000 }).toBeGreaterThan(20);
    await button(page, 'Pause').click();
    await expect(it.locator('.on-air')).toHaveText(/^Paused/);
    await expect(page).toHaveTitle(/^❙❙ Recorder/);
    const before = await it.locator('.since').textContent();
    await page.waitForTimeout(2500);
    await expect(it.locator('.since')).toHaveText(before!);
    await button(page, 'Go on').click();
    await expect(it.locator('.since')).toHaveText('0:04', { timeout: 15_000 * PATIENT });
    await button(page, 'Stop').click();
    expect(await tracks(page)).toEqual(['audio ended']);
    const [file] = await saves(page, () => button(page, 'Save').click());
    expect(file!.name).toMatch(/^Voice .*\.(m4a|webm|ogg)$/);
    const { video, audio } = await film(file!.data);
    expect([video, !!audio]).toEqual([null, true]);
    const long = (await says(file!.data))!;
    expect(long).toBeGreaterThan(3.4);
    // With the break in it, it would be longer than six.
    if (PATIENT === 1) expect(long).toBeLessThan(5.8);
    // And there is no hole where the break was.
    const all = await pieces(file!.data, 'audio');
    expect(Math.max(...all.slice(1).map((p, i) => p.at - all[i]!.at))).toBeLessThan(0.5);
  });

  test('records the screen with a voice, and counts to three before it does', async ({ visit }) => {
    const page = await visit('workshop/recorder/');
    const it = tool(page);
    await it.getByRole('radio', { name: 'The screen', exact: true }).check();
    await button(page, 'Record').click();
    await expect(it.locator('.counting')).toHaveText('3', { timeout: 15_000 * PATIENT });
    await expect(it.locator('.on-air')).toHaveText('Begins in a moment');
    await expect(it.locator('.since')).toHaveText('0:02', { timeout: 20_000 * PATIENT });
    expect(await asked(page)).toEqual(['getDisplayMedia', 'getUserMedia']);
    await button(page, 'Stop').click();
    expect((await tracks(page)).every((t) => t.endsWith('ended'))).toBe(true);
    const [file] = await saves(page, () => button(page, 'Save').click());
    expect(file!.name).toMatch(/^Screen /);
    const { video, audio } = await film(file!.data);
    expect([!!video, !!audio]).toEqual([true, true]);
    expect(await says(file!.data)).toBeGreaterThan(1.5);
  });

  test('can be stopped before it has begun, and then nothing stays on', async ({ visit }) => {
    const page = await visit('workshop/recorder/');
    await tool(page).getByRole('radio', { name: 'The camera', exact: true }).check();
    await button(page, 'Record').click();
    await expect(tool(page).locator('.counting')).toHaveText(/[23]/, { timeout: 15_000 * PATIENT });
    await button(page, 'Never mind').click();
    await expect(button(page, 'Record')).toBeVisible();
    expect((await tracks(page)).every((t) => t.endsWith('ended'))).toBe(true);
    await expect(tool(page).locator('.takes li')).toHaveCount(0);
  });

  test('lets go of everything when somebody leaves, and keeps what there was', async ({ visit }) => {
    const page = await visit('workshop/recorder/');
    const it = tool(page);
    await pick(page, 'The camera');
    await button(page, 'Record').click();
    await expect(it.locator('.since')).toHaveText('0:02', { timeout: 15_000 * PATIENT });
    await page.evaluate(() => void window.casa.go('workshop'));
    await expect.poll(() => tracks(page), { timeout: 10_000 }).not.toContain('video live');
    expect(await tracks(page)).not.toContain('audio live');
    await land(page, 'workshop');
    await expect(page).toHaveTitle(/^The workshop/);
    await page.evaluate(() => void window.casa.go('workshop/recorder'));
    await land(page, 'workshop/recorder');
    await expect(it).toContainText('I have stopped when you left.');
    await expect(it.locator('.takes li')).toHaveCount(1, { timeout: 15_000 * PATIENT });
  });

  test('stops when somebody ends it with the button of their browser, and a window can be wound forward as well', async ({ visit, browserName }) => {
    const page = await visit('workshop/recorder/');
    // A window can change its size, so it goes into a WebM. That is the one that says it goes on forever, if nobody repairs it.
    await page.evaluate(() => {
      const real = MediaStreamTrack.prototype.getSettings;
      MediaStreamTrack.prototype.getSettings = function () {
        return { ...real.call(this), displaySurface: 'window' };
      };
    });
    await pick(page, 'The screen');
    await button(page, 'Record').click();
    await expect(tool(page).locator('.since')).toHaveText('0:02', { timeout: 15_000 * PATIENT });
    // Nobody but the browser can press that button. But this is all a page hears of it.
    await page.evaluate(() => (window as unknown as { ends(kind: string): void }).ends('video'));
    // If there is no film, this says what the sheet says instead.
    await expect(tool(page)).toContainText('Take it along', { timeout: 15_000 * PATIENT });
    await expect(tool(page).locator('.takes li')).toHaveCount(1);
    expect((await tracks(page)).every((t) => t.endsWith('ended'))).toBe(true);
    const { long, at } = await wound(page);
    expect(long).toBeGreaterThan(1);
    expect(long).toBeLessThan(6 * PATIENT);
    expect(at).toBeCloseTo(1, 1);
    if (browserName === 'chromium') await expect(tool(page).locator('.takes strong')).toHaveText(/\.webm$/);
  });

  test('only begins once it can mix what it hears', async ({ visit, page }) => {
    await page.addInitScript(() => {
      const { resume } = AudioContext.prototype;
      const can = new Promise<void>((go) => Object.assign(window, { go }));
      // The first two are the microphones of this test. Whoever comes after them mixes.
      const first = new Set<AudioContext>();
      AudioContext.prototype.resume = async function () {
        if (first.size < 2) first.add(this);
        if (!first.has(this)) await can;
        return resume.call(this);
      };
    });
    await visit('workshop/recorder/');
    await pick(page, 'The screen');
    await button(page, 'Record').click();
    await expect.poll(() => asked(page), { timeout: 15_000 * PATIENT }).toEqual(['getDisplayMedia', 'getUserMedia']);
    await page.waitForTimeout(500);
    await expect(button(page, 'Never mind')).toBeVisible();
    await page.evaluate(() => (window as unknown as { go(): void }).go());
    await expect(tool(page).locator('.on-air')).toHaveText(/^Recording/, { timeout: 15_000 * PATIENT });
    await button(page, 'Stop').click();
    await expect(tool(page)).toContainText('Take it along', { timeout: 15_000 * PATIENT });
  });

  test('asks before it throws something away that nobody has saved', async ({ visit }) => {
    const page = await visit('workshop/recorder/');
    await pick(page, 'Only my voice');
    await button(page, 'Record').click();
    await expect(tool(page).locator('.since')).toHaveText('0:01', { timeout: 15_000 * PATIENT });
    await button(page, 'Stop').click();
    await button(page, 'Throw away').click();
    await expect(tool(page).locator('.takes li')).toHaveCount(1);
    await button(page, 'Really? It is not saved').click();
    await expect(tool(page).locator('.takes li')).toHaveCount(0);
    await expect(button(page, 'Record')).toBeFocused();
  });

  test('can be used with nothing but a keyboard', async ({ visit, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari only goes to buttons with Option held down, and this is about ours');
    const page = await visit('workshop/recorder/');
    await pick(page, 'Only my voice');
    await button(page, 'Record').focus();
    await page.keyboard.press('Enter');
    // The next key somebody needs is under their fingers already, and it does not vanish from there.
    await expect(tool(page).locator('.since')).toHaveText('0:01', { timeout: 15_000 * PATIENT });
    await expect(button(page, 'Stop')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(tool(page).locator('.takes li')).toHaveCount(1, { timeout: 15_000 * PATIENT });
    await expect(button(page, 'Save')).toBeFocused();
  });
});

test('in a browser that can record nothing, there is nothing to press', async ({ visit, page }) => {
  await page.addInitScript(() => void Reflect.deleteProperty(window, 'MediaRecorder'));
  await visit('workshop/recorder/');
  for (const what of ['The camera', 'Only my voice']) {
    await tool(page).getByRole('radio', { name: what, exact: true }).check();
    await expect(tool(page)).toContainText('This browser cannot record anything.');
    await expect(button(page, 'Record')).toBeHidden();
  }
});

test.describe('a recorder that cannot', () => {
  test.skip(nothing, WHY);

  const refuse = (name: string) => (page: Page) => page.addInitScript((name) => {
    for (const how of ['getUserMedia', 'getDisplayMedia'] as const) if (navigator.mediaDevices) MediaDevices.prototype[how] = () => Promise.reject(new DOMException('no', name));
  }, name);

  test('says so when somebody says no, and lets them try again', async ({ visit, page }) => {
    await refuse('NotAllowedError')(page);
    await visit('workshop/recorder/');
    await pick(page, 'The camera');
    await button(page, 'Record').click();
    await expect(tool(page)).toContainText('Nothing was recorded. The camera stays off, because you said no');
    await expect(button(page, 'Record')).toBeFocused();
    await expect(tool(page).locator('.on-air')).toBeHidden();
    await tool(page).getByRole('radio', { name: 'The screen', exact: true }).check();
    await expect(tool(page)).not.toContainText('because you said no');
    await button(page, 'Record').click();
    await expect(tool(page)).toContainText('nobody picked a screen');
  });

  test('says when there is no microphone', async ({ visit, page }) => {
    await refuse('NotFoundError')(page);
    await visit('workshop/recorder/');
    await pick(page, 'Only my voice');
    await button(page, 'Record').click();
    await expect(tool(page)).toContainText('I cannot find a microphone here.');
  });

  test('sends whoever has an iPhone to the button their phone has for that', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL: baseURL!, viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1' });
    const page = await context.newPage();
    // An iPhone says that it can. Then nothing is asked, and nothing ever happens.
    await page.addInitScript(() => Object.defineProperty(MediaDevices.prototype, 'getDisplayMedia', { value: () => new Promise(() => {}) }));
    await page.goto('/workshop/recorder/');
    await expect(button(page, 'Record')).toBeVisible({ timeout: 30_000 * PATIENT });
    await expect(tool(page).getByRole('radio', { name: 'The camera', exact: true })).toBeChecked();
    await tool(page).getByRole('radio', { name: 'The screen', exact: true }).check();
    await expect(tool(page)).toContainText('there is a button for it in the Control Centre');
    // There is nothing to press that could not work.
    await expect(button(page, 'Record')).toBeHidden();
    await tool(page).getByRole('radio', { name: 'The camera', exact: true }).check();
    await expect(button(page, 'Record')).toBeVisible();
    await expect(tool(page).getByText('Away from me')).toBeVisible();
    await context.close();
  });
});
