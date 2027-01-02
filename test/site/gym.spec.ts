import type { Page } from '@playwright/test';
import { BEST, exercise, EXERCISES, type Id } from '../../src/gym/training/exercises';
import { plan, suits, type Plan, type Wish } from '../../src/gym/training/session';
import { beeps, hear, listen, note, part } from './ear';
import { expect, PATIENT, saves, test } from './kit';
import { lips } from './voices';

const sheet = (page: Page, id: string) => page.locator(`[data-gym=${id}]`);
const name = (id: Id) => exercise(id).name;
/** The names of the exercises in a part of the plan, from its title on. */
const list = (page: Page, title: string) => sheet(page, 'workout').locator(`h3:has-text("${title}") + ol .who > span`).allTextContents();

/** Leaves a workout behind that somebody has stopped in the middle of, so many seconds after it began. */
async function halfway(page: Page, wish: Wish, at: (plan: Plan) => number, worked: (plan: Plan) => number[] = () => []): Promise<Plan> {
  const it = plan(wish);
  const kept = JSON.stringify({ plan: it, at: at(it), ran: at(it), worked: worked(it), when: Date.now() });
  await page.addInitScript((kept) => localStorage.getItem('gym:run') ?? localStorage.setItem('gym:run', kept), kept);
  return it;
}
/** When a step begins, in seconds from the start. */
const begins = ({ steps }: Plan, i: number) => steps.slice(0, i).reduce((sum, s) => sum + s.seconds, 0);

test.describe('the plan for today', () => {
  test('trains one of three parts of the body, the best exercise for each muscle first', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('gym/workout/');
    const it = sheet(page, 'workout');
    await expect(it.locator('.zones label')).toHaveCount(3);
    // With only ten minutes nobody gets worse exercises, only fewer.
    await it.getByLabel('How long do you have?').fill('10');
    await expect(it.locator('.minutes')).toHaveText('10 minutes');
    for (const [zone, first] of [['Push', 'chest'], ['Pull', 'back'], ['Legs', 'squat']] as const) {
      await it.locator('.zones label', { hasText: zone }).click();
      await expect(it.locator('.sum')).toContainText('3 exercises, 3 rounds.');
      const short = await list(page, 'The circle');
      expect(short).toHaveLength(3);
      expect(short[0]).toBe(name(BEST[first].loaded[0]!));
    }
    await it.getByLabel('How long do you have?').fill('60');
    await expect(it.locator('.sum')).toContainText('8 exercises, 4 rounds.');
    const long = [...(await list(page, 'First circle')), ...(await list(page, 'Second circle'))];
    expect(new Set(long).size).toBe(8);
    expect(await list(page, 'Warm-up')).not.toHaveLength(0);
    expect(await list(page, 'Cool-down')).not.toHaveLength(0);
  });

  test('gets along without dumbbells, and without jumps', async ({ visit }) => {
    const page = await visit('gym/workout/');
    const it = sheet(page, 'workout');
    const without = (what: string) => it.locator(`fieldset:has-text("${what}")`).last().getByRole('radio', { name: 'Without' }).check();
    const ids = Object.fromEntries(Object.entries(EXERCISES).map(([id, { name }]) => [name, id as Id]));
    await expect(it.locator('.sum')).toContainText('You need dumbbells');
    await without('Dumbbells');
    await without('Impact');
    await expect(it).toContainText('No jumps, and nothing that is rough on loose joints.');
    for (const zone of ['Push', 'Pull', 'Legs']) {
      await it.locator('.zones label', { hasText: zone }).click();
      await expect(it.locator('.sum')).not.toContainText('dumbbells');
      // Nobody has a weight here that would tell them.
      await expect(it.getByText('By the end of each set it should be hard, with about two or three more left in you.')).toBeVisible();
      const all = await it.locator('.plan .who > span').allTextContents();
      expect(all.length).toBeGreaterThan(8);
      for (const one of all) expect(suits(ids[one]!, { dumbbells: false, impact: false }), one).toBe(true);
    }
    // It remembers what somebody has said about themselves.
    await page.reload();
    await expect(it.locator('.sum')).not.toContainText('dumbbells');
  });

  test('goes easy on hands that need a rest', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('gym/workout/');
    const it = sheet(page, 'workout');
    const ids = Object.fromEntries(Object.entries(EXERCISES).map(([id, { name }]) => [name, id as Id]));
    const everything = () => it.locator('.plan .who > span').allTextContents();
    await expect(it.locator('.sum')).toContainText('6 exercises, 4 rounds.');
    const usual = await everything();
    await it.getByRole('radio', { name: 'Easy on the hands' }).check();
    await expect(it).toContainText('Nothing in here puts weight on the palms');
    // Nobody gets asked about dumbbells and jumps, because there are none.
    for (const what of ['Dumbbells', 'Impact']) await expect(it.locator(`fieldset:has-text("${what}")`).last()).toBeHidden();
    for (const minutes of ['10', '60']) {
      await it.getByLabel('How long do you have?').fill(minutes);
      for (const zone of ['Push', 'Pull', 'Legs']) {
        await it.locator('.zones label', { hasText: zone }).click();
        await expect(it.locator('.sum')).not.toContainText('dumbbells');
        const all = await everything();
        expect(all.length).toBeGreaterThan(4);
        for (const one of all) expect(exercise(ids[one]!).hands, `${zone}, ${minutes} minutes: ${one}`).toBeTruthy();
      }
    }
    // Every one of them says what the hands do, and so does whatever could be done instead.
    const row = it.locator('h3:has-text("First circle") + ol .move').first();
    await row.locator('h4 button').click();
    await expect(row).toContainText(`Hands: ${exercise(ids[(await row.locator('.who > span').textContent())!]!).hands}`);
    await row.locator('.others button').first().click();
    await expect(it.locator('.move.open')).toContainText('Hands: ');
    // It stays like that until somebody says otherwise, and then everything is as it was.
    await page.reload();
    await expect(it.getByRole('radio', { name: 'Easy on the hands' })).toBeChecked();
    await expect(it).toContainText('Nothing in here puts weight on the palms');
    await it.getByRole('radio', { name: 'The usual' }).check();
    await expect(it.getByText('Nothing in here puts weight on the palms')).toBeHidden();
    await it.getByLabel('How long do you have?').fill('30');
    await it.locator('.zones label', { hasText: 'Push' }).click();
    expect(await everything()).toEqual(usual);
  });

  test('has an address for hands that need a rest', async ({ visit, page }) => {
    await visit('gym/workout/', { hash: 'hands' });
    const it = sheet(page, 'workout');
    await expect(it.getByRole('radio', { name: 'Easy on the hands' })).toBeChecked();
    await expect(it.locator('.zones label', { hasText: 'Push' })).toBeVisible();
    // Whoever goes back to the usual one has not come for that any more.
    await it.getByRole('radio', { name: 'The usual' }).check();
    expect(new URL(page.url()).hash).toBe('');
    await page.evaluate(() => void (location.hash = 'hands'));
    await expect(it.getByRole('radio', { name: 'Easy on the hands' })).toBeChecked();
  });

  test.describe(() => {
    test.use({ drawn: true });
    test('shows how it is done, and offers something else', async ({ visit }) => {
      const page = await visit('gym/workout/');
      const it = sheet(page, 'workout');
      const row = it.locator('h3:has-text("circle") + ol .move').first();
      const before = await row.locator('.who > span').textContent();
      await row.locator('h4 button').click();
      await expect(row.locator('.how li').first()).toBeVisible();
      await expect(row.getByRole('link', { name: 'Watch a person do it' })).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/results\?search_query=how%20to%20do%20/);
      // The coach moves: whoever keeps looking at the mat never sees the same thing twice.
      const mat = () => page.evaluate(() => {
        const scene = document.querySelector<HTMLCanvasElement>('.scene')!;
        const it = Object.assign(document.createElement('canvas'), { width: scene.width / 2, height: scene.height });
        it.getContext('2d')!.drawImage(scene, 0, 0);
        return it.toDataURL();
      });
      const seen = new Set<string>();
      await expect.poll(async () => seen.add(await mat()).size, { timeout: 25_000 * PATIENT }).toBeGreaterThan(2);
      await row.locator('.others button').first().click();
      const after = await it.locator('h3:has-text("circle") + ol .move').first().locator('.who > span').textContent();
      expect(after).not.toBe(before);
    });
  });
});

test.describe('a workout', () => {
  test('counts down, waits when it is told to, and goes on', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('gym/workout/');
    const it = sheet(page, 'workout');
    const head = it.locator('.run .head');
    const left = async () => Number((await head.locator('.total').textContent())!.replace(/^(\d+):(\d+).*$/, (_, m: string, s: string) => String(Number(m) * 60 + Number(s))));
    await it.getByLabel('How long do you have?').fill('10');
    await it.getByRole('button', { name: 'Start' }).click();
    await expect(head).toContainText('Get ready');
    await expect(it.locator('.flaps')).toBeVisible();
    const [from, t] = [await left(), Date.now()];
    expect(from).toBeGreaterThan(597);
    await page.waitForTimeout(3000);
    // Both of them are whole seconds, and it takes a moment to ask.
    expect(Math.abs(from - (await left()) - (Date.now() - t) / 1000)).toBeLessThan(process.env.CI ? 2.5 : 1.2);
    // Escape stops the clock, and does not lead out of the room.
    await page.keyboard.press('Escape');
    await expect(head).toContainText('Paused');
    await expect(it.getByRole('button', { name: 'Go on' })).toBeVisible();
    const stands = await left();
    await page.waitForTimeout(1500);
    expect(await left()).toBe(stands);
    await it.getByRole('button', { name: 'Go on' }).click();
    await expect.poll(left).toBeLessThan(stands);
    await it.getByRole('button', { name: 'Skip' }).click();
    await expect(head).toContainText('Warm-up');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(head).toContainText('Rest');
    await expect(head).toContainText('Round 1 of 3');
    await page.keyboard.press('ArrowRight');
    await expect(head).toContainText('Work');
    await page.keyboard.press('ArrowLeft');
    await expect(head).toContainText('Rest');
    // Nothing was done yet, so there is nothing to write down.
    await it.getByRole('button', { name: 'Stop' }).click();
    await expect(it.getByRole('button', { name: 'Start' })).toBeVisible();
  });

  test('goes on where somebody stopped', async ({ visit, page }) => {
    const wish: Wish = { zone: 'legs', minutes: 20, dumbbells: true, impact: false };
    const it = await halfway(page, wish, () => 300);
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    await expect(gym.locator('.again')).toContainText('You stopped in the middle of legs day, with 15 minutes left.');
    await gym.getByRole('button', { name: 'Go on' }).click();
    const step = it.steps.findIndex((_, i) => begins(it, i + 1) > 300);
    await expect(gym.locator('.run h3')).toHaveText(name(it.steps[step]!.id));
    // It is still there when somebody closes the page by mistake.
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(gym.locator('.again')).toContainText('legs day');
    await gym.getByRole('button', { name: 'Forget it' }).click();
    await expect(gym.locator('.again')).toBeHidden();
  });

  // The first tick is due while the loudspeakers are still waking up, or soon after that.
  for (const [where, far, before, unsure] of [
    ['', 0, 7.4, 0],
    [', also in headphones that are far away', 0.24, 7.9, 0],
    [', even if the computer is never quite sure how far they are', 0, 7.4, 25],
  ] as const) test(`ticks once a second, and says something else when it is time to rest${where}`, { tag: '@heard' }, async ({ visit, page }) => {
    const wish: Wish = { zone: 'push', minutes: 10, dumbbells: true, impact: true };
    await listen(page);
    // A browser only knows how far away they are once something has got there.
    if (far) await page.addInitScript((far) => {
      AudioContext.prototype.getOutputTimestamp = function () {
        return this.currentTime > far ? { contextTime: this.currentTime - far, performanceTime: performance.now() } : { contextTime: 0, performanceTime: 0 };
      };
      Object.defineProperty(AudioContext.prototype, 'outputLatency', { get(this: AudioContext) { return this.currentTime > far ? far : 0; } });
    }, far);
    // Busy computers look at their clock a bit late now and then. This one does so every other second. Only the ear knows better.
    if (unsure) await page.addInitScript((unsure) => {
      const real = AudioContext.prototype.getOutputTimestamp;
      AudioContext.prototype.getOutputTimestamp = function () {
        const { contextTime = 0, performanceTime = 0 } = real.call(this);
        return { contextTime, performanceTime: performanceTime + (window.ear.on && Math.floor(performance.now() / 1000) % 2 ? unsure : 0) };
      };
    }, unsure);
    // A bit more than seven seconds before the first rest after some work.
    const rest = (p: Plan) => p.steps.findIndex((s, i) => s.phase === 'rest' && p.steps[i - 1]!.phase === 'work');
    await halfway(page, wish, (p) => begins(p, rest(p)) - before);
    await visit('gym/workout/');
    const heard = await hear(page, 10.4, async () => {
      await sheet(page, 'workout').getByRole('button', { name: 'Go on' }).click();
      await page.evaluate(() => {
        const seen: number[] = (window.seen = []);
        new MutationObserver(() => seen.push(performance.now())).observe(document.querySelector('.run .total')!, { childList: true });
      });
    });
    const all = beeps(heard);
    const change = all.findIndex((b) => b.loud > 0.12);
    expect(change).toBeGreaterThanOrEqual(5);
    // Exactly a second between any two of them, before and after.
    for (let i = 1; i < all.length; i++) expect(Math.abs(all[i]!.at - all[i - 1]!.at - 1), `between ${i} and ${i + 1}`).toBeLessThan(0.02);
    const [last, others, after] = [all.slice(change - 3, change), all.slice(0, change - 3), all.slice(change + 1)];
    // The number changes when the sound leaves the loudspeakers, and not when it is sent there. That is a long way with some headphones.
    const seen = await page.evaluate(() => window.seen);
    const off = all.slice(2).map((b) => Math.min(...seen.map((t) => Math.abs(t - heard.when - b.at * 1000)))).sort((a, b) => b - a);
    // A computer without a graphics card may be busy when one of them is due. The sound is on time all the same.
    expect(off[0]).toBeLessThan(45 * PATIENT);
    expect(off[1]).toBeLessThan(45);
    // The last three before a change are deeper, and a bit louder. All of them are soft.
    for (const b of last) expect(Math.abs(b.hz / 1320 - 1)).toBeLessThan(0.12);
    for (const b of [...others, ...after]) expect(Math.abs(b.hz / 2350 - 1), `${b.hz} Hz`).toBeLessThan(0.12);
    for (const b of [...others, ...after]) expect(b.loud).toBeLessThan(0.05);
    expect(all[change]!.loud).toBeGreaterThan(Math.max(...last.map((b) => b.loud)) * 1.5);
    // Down means rest: an E, and then a G below it.
    const { at } = all[change]!;
    expect(Math.abs(note(part(heard, at + 0.01, at + 0.14), 300, 2000) / 659.25 - 1)).toBeLessThan(0.02);
    expect(Math.abs(note(part(heard, at + 0.3, at + 0.7), 300, 2000) / 392 - 1)).toBeLessThan(0.02);
  });

  test('goes up when the work begins, and is silent when it should be', { tag: '@heard' }, async ({ visit, page }) => {
    const wish: Wish = { zone: 'pull', minutes: 10, dumbbells: true, impact: true };
    await listen(page);
    const work = (p: Plan) => p.steps.findIndex((s) => s.phase === 'work');
    await halfway(page, wish, (p) => begins(p, work(p)) - 4.4);
    await visit('gym/workout/');
    const it = sheet(page, 'workout');
    const heard = await hear(page, 6, () => it.getByRole('button', { name: 'Go on' }).click());
    const go = beeps(heard).find((b) => b.loud > 0.12)!;
    expect(Math.abs(note(part(heard, go.at + 0.01, go.at + 0.12), 300, 2000) / 783.99 - 1)).toBeLessThan(0.03);
    expect(Math.abs(note(part(heard, go.at + 0.3, go.at + 0.6), 300, 2000) / 1046.5 - 1)).toBeLessThan(0.02);
    await expect(it.locator('.run .head')).toContainText('Work');
    // Whoever skips hears it too, every time. The last time the browser has to think about it for a moment.
    for (let i = 0; i < 4; i++) {
      if (i === 3) await page.evaluate(() => {
        const { setItem } = Storage.prototype;
        Storage.prototype.setItem = function (...it) {
          for (const until = performance.now() + 16; performance.now() < until; );
          return setItem.apply(this, it);
        };
      });
      const skipped = beeps(await hear(page, 1.2, () => page.keyboard.press('ArrowRight')));
      expect(skipped.filter((b) => b.loud > 0.12)).toHaveLength(1);
    }
    await it.locator('.run .noise').getByRole('radio', { name: 'Off' }).check();
    await page.waitForTimeout(400);
    expect(beeps(await hear(page, 3))).toHaveLength(0);
    // Pausing stops what is on its way as well.
    await it.locator('.run .noise').getByRole('radio', { name: 'Loud' }).check();
    await page.waitForTimeout(400);
    expect(beeps(await hear(page, 2.5)).length).toBeGreaterThanOrEqual(2);
    await it.getByRole('button', { name: 'Pause' }).click();
    await page.waitForTimeout(200);
    expect(beeps(await hear(page, 2.5))).toHaveLength(0);
  });

  const wish: Wish = { zone: 'pull', minutes: 20, dumbbells: true, impact: false };
  const said = (page: Page) => page.evaluate(() => window.lips.said);
  const voice = (page: Page) => sheet(page, 'workout').getByLabel('Say what to do');
  /** The first set that has two sides, and the rest before it. */
  const sided = ({ steps }: Plan) => steps.findIndex((s) => s.phase === 'work' && s.side === 'left');

  test('has a voice that only ever names what there is to do', async ({ visit, page }) => {
    await lips(page);
    const it = await halfway(page, wish, (p) => begins(p, sided(p) - 1) + 1);
    const at = sided(it);
    const one = name(it.steps[at]!.id);
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    // Nobody trains yet, so there is no exercise to talk about, not even as an example.
    await voice(page).check();
    await expect.poll(() => said(page)).toEqual(['I will tell you what to do.']);
    await voice(page).uncheck();
    await gym.getByRole('button', { name: 'Go on' }).click();
    await expect(gym.locator('.run h3')).toHaveText(one);
    await voice(page).check();
    await expect.poll(() => said(page)).toEqual(['I will tell you what to do.', `Rest. Next: ${one}, left side first.`]);
    // Once more as it begins, and then in the middle.
    await gym.getByRole('button', { name: 'Skip' }).click();
    await expect.poll(async () => (await said(page)).slice(2)).toEqual([`${one}, left side.`]);
    expect((await said(page)).join(' ')).not.toMatch(/push-up/i);
  });

  test('says in the middle when it is time for the other side', async ({ visit, page }) => {
    await lips(page);
    await page.addInitScript(() => localStorage.setItem('gym:sound', JSON.stringify({ voice: true })));
    const it = await halfway(page, wish, (p) => begins(p, sided(p) + 1) - 3);
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    await gym.getByRole('button', { name: 'Go on' }).click();
    await expect(gym.locator('.run .now')).toContainText('Left side');
    await expect(gym.locator('.run .now')).toContainText('Right side', { timeout: 8000 * PATIENT });
    await expect(gym.locator('.run h3')).toHaveText(name(it.steps[sided(it)]!.id));
    await expect.poll(async () => (await said(page)).at(-1)).toBe('Other side.');
  });

  test('says in the middle when it goes the other way round', async ({ visit, page }) => {
    await lips(page);
    await page.addInitScript(() => localStorage.setItem('gym:sound', JSON.stringify({ voice: true })));
    const turns = (p: Plan) => p.steps.findIndex((s) => s.back);
    const it = await halfway(page, { ...wish, zone: 'push' }, (p) => begins(p, turns(p)) - 3);
    expect(name(it.steps[turns(it)]!.id)).toBe('Arm circles');
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    await gym.getByRole('button', { name: 'Go on' }).click();
    await expect(gym.locator('.run h3')).toHaveText('Arm circles');
    await expect(gym.locator('.run .now')).not.toContainText('The other way round');
    await expect(gym.locator('.run .now')).toContainText('The other way round', { timeout: 8000 * PATIENT });
    await expect.poll(async () => (await said(page)).at(-1)).toBe('The other way round.');
  });

  test('does not write down what somebody has left out', async ({ visit, page }) => {
    // The first two sets are done, and the third has only a few seconds left.
    const third = (p: Plan) => p.steps.findIndex((s) => s.phase === 'work' && s.place === 2);
    const before = (p: Plan) => p.steps.flatMap((s, i) => (s.phase === 'work' && i < third(p) ? [i] : []));
    const it = await halfway(page, { ...wish, zone: 'push' }, (p) => begins(p, third(p) + 1) - 5, before);
    const [one, two, three] = it.blocks[0]!.picks.map((p) => p.id);
    expect([one, two, three].filter((id) => exercise(id!).sides)).toEqual([]);
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    await gym.getByRole('button', { name: 'Go on' }).click();
    await expect(gym.locator('.run h3')).toHaveText(name(three!));
    await gym.getByRole('button', { name: 'Skip' }).click();
    await expect(gym.locator('.run .head')).toContainText('Rest');
    await gym.getByRole('button', { name: 'Stop' }).click();
    await gym.getByRole('button', { name: 'Write it down' }).click();
    await expect(gym.locator('.after')).toContainText('2 sets');
    const [entry] = await page.evaluate(() => JSON.parse(localStorage.getItem('gym:diary')!) as { sets: object }[]);
    expect(entry!.sets).toEqual({ [one!]: 1, [two!]: 1 });
  });

  test('leaves out both sides of what somebody leaves out', async ({ visit, page }) => {
    const it = await halfway(page, wish, (p) => begins(p, sided(p)) + 1);
    const at = sided(it);
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    await gym.getByRole('button', { name: 'Go on' }).click();
    await expect(gym.locator('.run .now')).toContainText('Left side');
    await gym.getByRole('button', { name: 'Skip' }).click();
    await expect(gym.locator('.run h3')).toHaveText(name(it.steps[at + 2]!.id));
    await expect(gym.locator('.run .head')).toContainText('Rest');
  });

  test('says what the hands do, if they need a rest', async ({ visit, page }) => {
    const it = await halfway(page, { ...wish, hands: false }, (p) => begins(p, sided(p)) + 1);
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    await gym.getByRole('button', { name: 'Go on' }).click();
    const { id } = it.steps[sided(it)]!;
    await expect(gym.locator('.run h3')).toHaveText(name(id));
    await expect(gym.locator('.run .tips')).toContainText(`Hands: ${exercise(id).hands}`);
  });

  test('gets written down when it is over', async ({ visit, page }) => {
    const wish: Wish = { zone: 'push', minutes: 15, dumbbells: true, impact: true };
    const it = await halfway(page, wish, (p) => begins(p, p.steps.length) - 6, (p) => p.steps.flatMap((s, i) => (s.phase === 'work' && i < p.steps.length - 1 ? [i] : [])));
    await visit('gym/workout/');
    const gym = sheet(page, 'workout');
    await gym.getByRole('button', { name: 'Go on' }).click();
    await expect(gym.locator('.after h3')).toHaveText('Well done.', { timeout: 12_000 * PATIENT });
    const sets = it.blocks[0]!.picks.length * it.blocks[0]!.rounds;
    await expect(gym.locator('.after')).toContainText(`15 minutes and ${sets} sets`);
    await gym.getByRole('link', { name: 'See the diary' }).click();
    const diary = sheet(page, 'diary');
    await expect(diary.locator('.sum')).toHaveText('1 workout this week, and 1 in all. That makes 15 minutes.');
    await expect(diary.locator('.today svg, .today canvas')).toBeVisible();
    await expect(diary.locator('.past tbody tr')).toHaveText([/Push\s*15 min\s*12 sets/]);
    // Whatever has had some work is not at nothing any more.
    await expect(diary.getByRole('row', { name: /^Chest/ }).locator('td span')).not.toHaveText('0');

    // The next one is due now.
    await page.goto('/gym/workout/');
    await expect(gym.locator('.zones label', { hasText: 'Push' })).toContainText('Today');
    await expect(gym.locator('.zones label', { hasText: 'Push' }).getByRole('radio')).not.toBeChecked();
  });
});

test.describe('the diary', () => {
  test('can be taken along, and things can be taken out of it', async ({ visit, page }) => {
    const day = 86_400_000;
    const entries = [9, 5, 2].map((ago, i) => ({ at: new Date(Date.now() - ago * day).toISOString(), zone: ['push', 'pull', 'legs'][i], minutes: 30 + i, planned: 30, sets: [{ 'push-up': 4 }, { 'bent-over-row': 4 }, { squat: 4 }][i] }));
    await page.addInitScript((kept) => localStorage.getItem('gym:diary') ?? localStorage.setItem('gym:diary', kept), JSON.stringify(entries));
    await visit('gym/diary/');
    const it = sheet(page, 'diary');
    await expect(it.locator('.sum')).toContainText('and 3 in all. That makes 1 hour and 33 minutes.');
    await expect(it.locator('.past tbody tr')).toHaveCount(3);
    await expect(it.locator('.past tbody tr').first()).toContainText('Legs');
    await expect(it.locator('.bars caption')).toHaveText('Sets for each muscle. The line is at 4 hard ones, which is enough to get somewhere. Ten or more are better for growing.');
    const [file] = await saves(page, () => it.getByRole('button', { name: 'Save it as a file' }).click());
    expect(JSON.parse(file!.data.toString())).toHaveLength(3);

    await it.locator('.past tbody tr').first().getByRole('button', { name: /^Remove Legs/ }).click();
    await expect(it.locator('.past tbody tr')).toHaveCount(2);
    await it.getByRole('button', { name: 'Put it back' }).click();
    await expect(it.locator('.past tbody tr')).toHaveCount(3);
    // The same file in another browser. What is there already does not come twice.
    await it.locator('.past tbody tr').first().getByRole('button', { name: /^Remove/ }).click();
    await it.locator('input[type=file]').setInputFiles({ name: 'gym-diary.json', mimeType: 'application/json', buffer: file!.data });
    await expect(it).toContainText('1 new workout from gym-diary.json.');
    await expect(it.locator('.past tbody tr')).toHaveCount(3);
    await it.locator('input[type=file]').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('"hello"') });
    await expect(it).toContainText('There is no diary in other.json.');
  });
});

test.describe('all exercises', () => {
  test('can be found by muscle, and each of them explains itself', async ({ visit }) => {
    const page = await visit('gym/exercises/');
    const it = sheet(page, 'exercises');
    const all = Object.keys(EXERCISES).length;
    await expect(it).toContainText(`${all} exercises.`);
    await expect(it.locator('.move')).toHaveCount(all);
    await it.getByRole('radio', { name: 'Chest' }).check();
    const chest = Object.values(EXERCISES).filter((e) => (e.works as readonly string[]).includes('chest')).map((e) => e.name);
    await expect(it.locator('h3:has-text("For the chest") + ol .who > span')).toHaveText(chest);
    // The people on the paper can be touched as well.
    await it.locator('.picks [data-muscle=quads]').first().click();
    await expect(it.getByRole('radio', { name: 'Thighs' })).toBeChecked();
    await expect(it.locator('h3').first()).toHaveText('For the thighs');
    await it.locator('.picks [data-muscle=quads]').first().click();
    await expect(it.getByRole('radio', { name: 'Everything' })).toBeChecked();
    for (const row of [it.locator('.move').first(), it.locator('.move').last()]) {
      await row.locator('h4 button').click();
      await expect(row.locator('.how li').first()).toBeVisible();
    }
    await expect(it.locator('.move.open')).toHaveCount(1);
  });

  test('can be only those that leave the hands alone', async ({ visit }) => {
    const page = await visit('gym/exercises/');
    const it = sheet(page, 'exercises');
    await it.locator('fieldset:has-text("Hands")').last().getByRole('radio', { name: 'Without' }).check();
    const fine = (Object.keys(EXERCISES) as Id[]).filter((id) => exercise(id).hands).map(name);
    await expect(it).toContainText(`${fine.length} exercises.`);
    expect((await it.locator('.move .who > span').allTextContents()).sort()).toEqual([...fine].sort());
    await it.locator('.move h4 button').first().click();
    await expect(it.locator('.move.open')).toContainText('Hands: ');
  });

  test('have an address each, even for somebody without dumbbells', async ({ visit }) => {
    const page = await visit('gym/exercises/');
    const it = sheet(page, 'exercises');
    await it.locator('fieldset:has-text("Dumbbells")').last().getByRole('radio', { name: 'Without' }).check();
    await expect(it.locator('.move', { hasText: 'Goblet squat' })).toHaveCount(0);
    await page.evaluate(() => void (location.hash = 'goblet-squat'));
    const row = it.locator('.move.open');
    await expect(row.locator('.who > span')).toHaveText('Goblet squat');
    await expect(row).toBeInViewport();
    await expect(row.locator('h4 button')).toBeFocused();
    // Whoever goes on to another one has not come for that one any more.
    await it.locator('.move h4 button').first().click();
    expect(new URL(page.url()).hash).toBe('');
    await expect(it.locator('.move.open')).toHaveCount(1);
  });

  test('are shown by a coach that can be turned around and slowed down', async ({ visit }) => {
    const page = await visit('gym/exercises/');
    const it = sheet(page, 'exercises');
    await it.locator('.move h4 button').first().click();
    const turn = it.getByRole('slider', { name: 'Turn the coach around' });
    await expect(turn).toBeVisible();
    const from = await turn.getAttribute('aria-valuenow');
    await turn.focus();
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await expect(turn).not.toHaveAttribute('aria-valuenow', from!);
    await it.getByRole('button', { name: 'Slower' }).click();
    await expect(it.getByRole('button', { name: 'Slower' })).toHaveAttribute('aria-pressed', 'true');
    await it.getByRole('button', { name: 'Stop moving' }).click();
    await expect(it.locator('.halt')).toHaveAttribute('aria-pressed', 'true');
  });
});
