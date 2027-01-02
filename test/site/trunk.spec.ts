import type { Page } from '@playwright/test';
import { bytes, hashed, keysOf } from '../../src/mine/secret';
import { houseOf } from '../../src/server/lock';
import { LOCK, PASSWORD } from '../lock';
import { from, ONLY_HERE, overheard, REAL, unlock } from './house';
import { expect, PATIENT, SILENCE, test } from './kit';

/** One person with two devices, and everybody else. There is only one trunk in the house, so these run one after the other. */
test.describe.configure({ mode: 'default' });

const it = (page: Page) => page.locator('[data-tool=trunk]');
const says = (page: Page) => it(page).getByRole('status').first();
const press = (page: Page, name: string) => it(page).getByRole('button', { name, exact: true }).click();
const OPEN = 'It is open on this device. What you do in here comes along to your others.';
const SHUT = 'It is locked. Only I have the password.';
const keeps = (page: Page, name: string) => page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? 'null') as unknown, name);
const soon = { timeout: 12_000 * PATIENT };
/** Whatever they keep, they have done themselves, before they come here. */
const has = (page: Page, all: Record<string, unknown>) => page.addInitScript((all) => {
  for (const [name, value] of Object.entries(all)) if (!localStorage.getItem(name)) localStorage.setItem(name, JSON.stringify(value));
}, all);

test('the trunk says whether it is locked', { tag: '@core' }, async ({ visit, page }) => {
  await visit('workshop/trunk/');
  // On the real one too, so that somebody notices when the lock has gone.
  await expect(says(page)).toHaveText(SHUT, soon);
  await expect(it(page).getByLabel('Password', { exact: true })).toBeVisible();
});

test.describe('the trunk', () => {
  test.skip(REAL, ONLY_HERE);
  test.beforeEach(async ({ page, request }) => {
    await from(page);
    const { salt, rounds } = houseOf({ HOUSE_LOCK: LOCK })!;
    const { shown } = await keysOf(PASSWORD, bytes(salt), rounds);
    expect(await (await request.post('/api/mine/', { data: { do: 'empty', proof: shown } })).json()).toHaveProperty('at');
  });

  test('takes everything along to the next device, and nobody can read it on the way', { tag: '@core' }, async ({ visit, friend, page }) => {
    const spoken = overheard(page, 'mine');
    const plan = { start: 4321, month: 77 };
    await has(page, { 'workshop:savings': plan, 'games:pinball': { best: 5000 } });
    await visit('workshop/trunk/');
    await unlock(page, 'trunk');
    await expect(says(page)).toHaveText(OPEN, soon);
    await expect(it(page).getByText(/^The same here and in the trunk since \d\d:\d\d\.$/)).toBeVisible(soon);

    const other = await friend('workshop/trunk/');
    await other.evaluate(() => localStorage.setItem('games:pinball', '{"best":7000}'));
    await unlock(other, 'trunk');
    await expect(says(other)).toHaveText(OPEN, soon);
    await expect.poll(() => keeps(other, 'workshop:savings'), soon).toEqual(plan);
    // Both have a record. The better one stays, and gets back to the first one as well.
    expect(await keeps(other, 'games:pinball')).toEqual({ best: 7000 });
    await expect(it(other).getByText(/^The same here/)).toBeVisible(soon);
    await press(page, 'Look again');
    await expect.poll(() => keeps(page, 'games:pinball'), soon).toEqual({ best: 7000 });

    // The password has never left, and neither has anything it keeps.
    expect(spoken.length).toBeGreaterThan(4);
    for (const text of spoken) expect(text).not.toMatch(new RegExp(`4321|savings|pinball|${PASSWORD}`));
  });

  test('goes along by itself, wherever in the house somebody is', async ({ visit, friend, page }) => {
    // The first answer takes its time, and somebody who is quick does not wait for it.
    let gone = () => {};
    const waits = new Promise<void>((go) => (gone = go));
    await page.route('**/api/mine/', async (route) => {
      if ((route.request().postDataJSON() as { have?: number }).have === 0) await waits;
      // Nobody is there any more to hear that one.
      await route.continue().catch(() => {});
    });
    await visit('workshop/trunk/');
    await unlock(page, 'trunk');
    await expect(says(page)).toHaveText(OPEN, soon);
    // On the next page nobody has to open it again.
    await visit('games/patience/');
    gone();
    const other = await friend('workshop/trunk/');
    await unlock(other, 'trunk');
    await expect(says(other)).toHaveText(OPEN, soon);
    await page.locator('[data-games].here').getByRole('button', { name: 'New game' }).click();
    await expect.poll(() => keeps(page, 'games:patience')).not.toBeNull();
    const cards = await keeps(page, 'games:patience');
    // It goes on its way after a few seconds without another move, and nobody has to do anything for that over there.
    await expect.poll(async () => {
      await press(other, 'Look again');
      return keeps(other, 'games:patience');
    }, soon).toEqual(cards);
  });

  test('takes the recipes and the shopping list along', async ({ visit, friend, page }) => {
    const recipe = { id: 'acorda', title: 'Açorda', serves: 2, makes: 'people', minutes: 20, lines: ['1/2 kg de pão'], steps: ['Simmer for 10 minutes.'], note: '', source: '', words: [], changed: 5 };
    await has(page, { 'kitchen:recipes': { mine: { acorda: recipe }, bin: {} }, 'kitchen:list': { recipes: {}, own: { a: { text: 'Candles', at: 1 } }, ticked: {} } });
    await visit('workshop/trunk/');
    await unlock(page, 'trunk');
    await expect(says(page)).toHaveText(OPEN, soon);
    await expect(it(page).getByText(/^The same here and in the trunk since/)).toBeVisible(soon);
    const other = await friend('workshop/trunk/');
    await unlock(other, 'trunk');
    await expect.poll(() => keeps(other, 'kitchen:recipes'), soon).toEqual({ mine: { acorda: recipe }, bin: {} });
    expect(await keeps(other, 'kitchen:list')).toEqual({ recipes: {}, own: { a: { text: 'Candles', at: 1 } }, ticked: {} });
  });

  test('takes along how heavy the dumbbells were, and a plan that is open somewhere else shows it', async ({ visit, friend }) => {
    const weight = (page: Page) => page.locator('[data-gym=workout] .move', { hasText: 'Dumbbell press on the floor' }).getByLabel('My weight');
    /** Opens the trunk on a device, goes to the gym with it, and looks up the exercise. */
    const train = async (go: typeof visit) => {
      const page = await go('workshop/trunk/');
      await unlock(page, 'trunk');
      await expect(it(page).getByText(/^The same here/)).toBeVisible(soon);
      await go('gym/workout/');
      await page.locator('[data-gym=workout] .move', { hasText: 'Dumbbell press on the floor' }).locator('h4 button').click();
      await expect(weight(page)).toHaveValue('');
      return page;
    };
    const [one, other] = [await train(visit), await train(friend)];
    await weight(one).fill('12,5');
    await weight(one).press('Tab');
    // Whoever takes the other device has it in front of them again, and that is when it looks.
    await expect.poll(async () => {
      await other.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      return weight(other).inputValue();
    }, soon).toBe('12.5');
  });

  test('stays shut without the password', async ({ visit, page }) => {
    await has(page, { 'games:pinball': { best: 5000 } });
    await visit('workshop/trunk/');
    await unlock(page, 'trunk', 'open sesame');
    await expect(it(page).getByRole('alert')).toHaveText('This is not the password.', soon);
    await expect(says(page)).toHaveText(SHUT);
    // Whoever has mistyped it can go on at once.
    await expect(it(page).getByLabel('Password', { exact: true })).toBeFocused();
    await unlock(page, 'trunk');
    await expect(says(page)).toHaveText(OPEN, soon);
  });

  test('says so when a browser cannot keep the key', async ({ visit, page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('Not in here.', 'InvalidStateError');
      };
    });
    await visit('workshop/trunk/');
    await unlock(page, 'trunk');
    await expect(it(page).getByRole('alert')).toHaveText('This is the password, but this browser doesn’t keep anything, so the trunk can’t stay open. Perhaps it is a private window.', soon);
    await expect(says(page)).toHaveText(SHUT);
  });

  test('has enough of whoever only guesses', async ({ visit, page }) => {
    await visit('workshop/trunk/');
    for (let i = 0; i < 12; i++) {
      await unlock(page, 'trunk', `guess ${i}`);
      await expect(it(page).getByRole('alert')).toHaveText('This is not the password.', soon);
      await expect(it(page).getByRole('button', { name: 'Open', exact: true })).toBeEnabled();
    }
    await unlock(page, 'trunk');
    await expect(it(page).getByRole('alert')).toHaveText('Too many wrong passwords have come from where you are. Try it again in an hour.', soon);
  });

  test('forgets a device that gets locked, and leaves everything where it is', async ({ visit, page }) => {
    await has(page, { 'games:pinball': { best: 5000 } });
    await visit('workshop/trunk/');
    await unlock(page, 'trunk');
    await expect(says(page)).toHaveText(OPEN, soon);
    await expect(it(page).getByText(/^The same here/)).toBeVisible(soon);
    await press(page, 'Lock this device');
    await expect(says(page)).toHaveText(SHUT);
    await page.reload();
    await expect(says(page)).toHaveText(SHUT, soon);
    expect(await keeps(page, 'games:pinball')).toEqual({ best: 5000 });
    expect(await keeps(page, 'casa:mine')).toBeNull();
  });

  test('tells the other devices when somebody has emptied it', async ({ visit, friend, page }) => {
    await has(page, { 'games:pinball': { best: 5000 } });
    await visit('workshop/trunk/');
    await unlock(page, 'trunk');
    await expect(it(page).getByText(/^The same here/)).toBeVisible(soon);
    const other = await friend('workshop/trunk/');
    await unlock(other, 'trunk');
    await expect(it(other).getByText(/^The same here/)).toBeVisible(soon);
    // Nobody does that by accident.
    await press(other, 'Empty the trunk');
    await expect(says(other)).toHaveText(OPEN);
    await press(other, 'Really? Throw it all out');
    await expect(says(other)).toHaveText('The trunk has been emptied. This device has kept everything it had, and forgotten the key.', soon);
    await press(page, 'Look again');
    await expect(says(page)).toHaveText('The trunk has been emptied. This device has kept everything it had, and forgotten the key.', soon);
    expect(await keeps(page, 'games:pinball')).toEqual({ best: 5000 });
    expect(await keeps(other, 'games:pinball')).toEqual({ best: 5000 });
  });
});

test.describe('without a lock', () => {
  test.use({ permissions: [] });

  test('the trunk makes one out of a password, which stays here', async ({ visit, page }) => {
    const spoken = overheard(page, 'mine');
    await page.route('**/api/mine/', (route) => route.fulfill({ json: { lock: null } }));
    await visit('workshop/trunk/');
    await expect(it(page).getByText('It has no lock yet, so it can’t be opened.')).toBeVisible(soon);
    const [first, again] = [it(page).getByLabel('Password', { exact: true }), it(page).getByLabel('Once more, so that there is no mistake in it')];
    await first.fill('liverpool');
    await again.fill('liverpool');
    await press(page, 'Make the lock');
    await expect(it(page).getByRole('alert')).toHaveText('This one is too easy to guess for a lock that everybody can walk up to.');
    await expect(it(page).getByLabel('The lock')).toHaveCount(0);

    const password = 'nine lanterns above a quiet harbour';
    await first.fill(password);
    await again.fill(password);
    await press(page, 'Make the lock');
    const lock = houseOf({ HOUSE_LOCK: await it(page).getByLabel('The lock').inputValue({ timeout: 30_000 * PATIENT }) })!;
    // It fits this password. And whoever tries others has to work for every single one.
    expect(lock.rounds).toBeGreaterThanOrEqual(600_000);
    expect(await hashed(bytes((await keysOf(password, bytes(lock.salt), lock.rounds)).shown))).toBe(lock.print);
    await expect(it(page).getByRole('listitem')).toHaveCount(3);
    for (const text of spoken) expect(text).not.toContain(password);
  });

  test('the trunk says so when it is closed, or when nobody answers', async ({ visit, page }) => {
    let how: 'closed' | 'silent' | 'fine' = 'closed';
    await page.route('**/api/mine/', (route) => (how === 'silent' ? route.abort() : route.fulfill({ json: how === 'closed' ? { why: 'closed' } : { lock: { salt: 'dGhlLXRlc3RzLW9mLWNhcw', rounds: 1000 } } })));
    await visit('workshop/trunk/', { fine: SILENCE });
    await expect(says(page)).toHaveText('This is closed at the moment. The house can’t reach the place where it keeps these things.', soon);
    how = 'silent';
    await press(page, 'Try it again');
    await expect(says(page)).toHaveText('Nobody answers. Are you online?', soon);
    how = 'fine';
    await press(page, 'Try it again');
    await expect(says(page)).toHaveText(SHUT, soon);
  });
});
