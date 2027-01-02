import type { Page } from '@playwright/test';
import { DRAWER } from '../../src/library/plan';
import { doors, inside, rooms } from './addresses';
import { address, expect, land, PATIENT, rested, tab, test, touch } from './kit';
import { ways, world } from './world';

const field = (page: Page) => page.getByRole('combobox', { name: 'Find something in the house' });
const fits = (page: Page) => page.getByRole('dialog', { name: 'Find something in the house' }).getByRole('option');
/** What gets read out to whoever does not see the list. */
const says = (page: Page) => page.getByRole('dialog', { name: 'Find something in the house' }).getByRole('status');
/** The card catalogue in the library, and the magnifying glass that does the same everywhere else. */
const catalogue = (page: Page) => page.locator('.here [data-spot=find]');
const glass = (page: Page) => page.locator('.lookup');
/** What one sees below the empty field: the fronts of the drawers, or the cards of the one that is open. */
const fronts = (page: Page) => page.getByRole('group', { name: 'The drawers' }).getByRole('button');
const front = (page: Page, name: string) => fronts(page).filter({ hasText: name });
const cards = (page: Page) => page.getByRole('group', { name: 'The drawers' }).getByRole('link');
/** How far the drawer of the catalogue is open, in metres. */
const open = (page: Page) => page.evaluate(([x, y, z]) => {
  const { scene } = window.casa['rooms'].get('')!.stage;
  return scene.children.find((it) => it.position.x === x && it.position.y === y)!.position.z - z;
}, DRAWER.at);
const opens = (page: Page) => expect.poll(() => open(page), { message: 'the drawer comes out', timeout: 5000 * PATIENT }).toBeGreaterThan(0.33);
const shuts = (page: Page) => expect.poll(() => open(page), { message: 'the drawer goes back in', timeout: 5000 * PATIENT }).toBe(0);
/** The key for it that works everywhere, and which one that is depends on the computer. */
const both = (page: Page) => page.evaluate(() => (/Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta+k' : 'Control+k'));

test.describe('finding something in the house', () => {
  test('takes one key, a few letters, and Enter', { tag: '@core' }, async ({ visit }) => {
    const page = await visit();
    // The label on the card catalogue says which key that is.
    await expect(page.getByRole('button', { name: 'Find something' }).locator('kbd')).toHaveText('/');
    await page.keyboard.press('/');
    // Nobody waits for a window before they write.
    await page.keyboard.type('crop');
    await expect(fits(page).first()).toContainText('Crop');
    await expect(fits(page).first()).toContainText('the workshop');
    // Whoever does not see the list hears where Enter leads, and everybody else sees a mark there.
    await expect(says(page)).toHaveText(/^(One fits|\d to pick from)\. Enter opens Crop, in the workshop\.$/);
    await expect(fits(page).first()).not.toHaveCSS('box-shadow', 'none');
    await page.keyboard.press('Enter');
    await land(page, 'workshop/crop');
    expect(address(page)).toBe('/workshop/crop/');
    await expect(page.getByRole('heading', { name: 'Crop', exact: true })).toBeFocused();
    // It was a walk like any other, so there is a way back.
    await page.goBack();
    await land(page, '');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    test('takes a button, and a finger', { tag: '@core' }, async ({ visit }) => {
      const page = await visit('gym/');
      await page.getByRole('button', { name: 'Find something' }).tap();
      await expect(field(page)).toBeFocused();
      await page.keyboard.type('chess');
      // The upper half of the window is all there is when the keyboard is up.
      const box = (await field(page).boundingBox())!;
      expect(box.y + box.height).toBeLessThan(664 / 3);
      // An older Safari would take the keyboard away from the field here, and the list with it, before the finger is up again.
      const taken = await fits(page).first().evaluate((it) => ['pointerdown', 'mousedown'].filter((kind) => it.dispatchEvent(new MouseEvent(kind, { bubbles: true, cancelable: true }))));
      expect(taken).toEqual([]);
      await fits(page).first().tap();
      await land(page, 'games/chess');
    });
  });

  test('works with the arrows as well, and says where they are', async ({ visit }) => {
    const page = await visit('music/', ways('finance/gold'));
    await page.keyboard.press(await both(page));
    await field(page).fill('gol');
    await expect(field(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(says(page)).toHaveText(/^\d to pick from\. Enter opens /);
    await page.keyboard.press('ArrowDown');
    // From here on, Enter means the one that the arrows are on.
    await expect(says(page)).toBeEmpty();
    await expect(fits(page).first()).toHaveCSS('box-shadow', 'none');
    await page.keyboard.press('ArrowDown');
    await expect(field(page)).toHaveAttribute('aria-activedescendant', /-1$/);
    // With another letter there is another list, and nobody has picked anything from that.
    await page.keyboard.type('d');
    await expect(field(page)).not.toHaveAttribute('aria-activedescendant');
    await page.keyboard.press('ArrowDown');
    const [id] = await fits(page).evaluateAll((all) => all.filter((it) => it.getAttribute('aria-selected') === 'true').map((it) => it.id));
    await expect(field(page)).toHaveAttribute('aria-activedescendant', id!);
    await page.keyboard.press('Enter');
    await land(page, 'finance/gold');
  });

  test('does not mind if somebody is quicker than the list', async ({ visit, page }) => {
    let send = () => {};
    const later = new Promise<void>((done) => (send = done));
    await page.route(/everything[^/]*\.js/, async (route) => {
      await later;
      await route.fallback();
    });
    await visit('workshop/');
    await page.getByRole('button', { name: 'Find something' }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.type('crop');
    await page.keyboard.press('Enter');
    send();
    await land(page, 'workshop/crop');
    await expect(field(page)).toBeHidden();
    // And it does not remember where somebody went the last time.
    await page.goBack();
    await land(page, 'workshop');
    await page.keyboard.press('/');
    await expect(field(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await expect(field(page)).toBeVisible();
    expect(address(page)).toBe('/workshop/');
  });

  test('goes away without a trace', async ({ visit }) => {
    const page = await visit('workshop/crop/');
    const key = page.getByRole('button', { name: 'Find something' });
    for (const away of [() => page.keyboard.press('Escape'), () => page.getByRole('button', { name: 'Never mind' }).click(), () => page.mouse.click(1200, 780)]) {
      await key.focus();
      await page.keyboard.press('Enter');
      await expect(field(page)).toBeFocused();
      await expect(field(page)).toHaveValue('');
      await away();
      await expect(field(page)).toBeHidden();
      await expect(key).toBeFocused();
      // Escape was for the window, and not for the room.
      expect(address(page)).toBe('/workshop/crop/');
      await page.keyboard.press('Enter');
      await field(page).fill('ches');
      await expect(fits(page).first()).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(field(page)).toBeHidden();
    }
  });

  test('leaves the letters to whoever is writing something', async ({ visit }) => {
    const page = await visit('games/chess/');
    const move = page.locator('.here').getByRole('textbox').first();
    await move.focus();
    await page.keyboard.type('a/b');
    await expect(move).toHaveValue('a/b');
    await expect(field(page)).toHaveCount(0);
    // The other key does not write anything.
    await page.keyboard.press(await both(page));
    await expect(field(page)).toBeFocused();
    await expect(move).toHaveValue('a/b');
  });

  test('does not get in the way of a book that is open', async ({ visit }) => {
    const page = await visit('study/shelf/', { hash: 'shop' });
    await expect(page.locator('.reader')).toBeVisible();
    await page.keyboard.press('/');
    await expect(field(page)).toHaveCount(0);
  });

  test('knows what is on a page, and opens it there', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('study/');
    const find = async (text: string, name: string) => {
      await page.keyboard.press('/');
      await page.keyboard.type(text);
      await expect(fits(page).first()).toContainText(name);
      await page.keyboard.press('Enter');
    };
    await find('undertone', 'Undertone');
    await land(page, 'study/shelf');
    await expect(page.locator('.reader')).toContainText('Undertone');
    await page.keyboard.press('Escape');
    await expect(page.locator('.reader')).toBeHidden();
    // Another one, for somebody who stands in front of it already.
    await find('chainlab', 'ChainLab');
    await expect(page.locator('.reader')).toContainText('ChainLab');
    await page.keyboard.press('Escape');
    await expect(page.locator('.reader')).toBeHidden();
    await find('pool, or', 'Pool, or Where');
    await land(page, 'games/books');
    await expect(page.locator('dialog.reading')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.reading')).toBeHidden();
    await find('bulgarian', 'Bulgarian split squat');
    await land(page, 'gym/exercises');
    await expect(page.locator('[data-gym=exercises] .move.open')).toContainText('Bulgarian split squat');
    // The same one again, after it has been closed.
    await page.locator('[data-gym=exercises] .move.open h4 button').click();
    await expect(page.locator('[data-gym=exercises] .move.open')).toHaveCount(0);
    await find('bulgarian', 'Bulgarian split squat');
    await expect(page.locator('[data-gym=exercises] .move.open')).toBeInViewport();
    await find('every exercise', 'Every exercise');
    // Already there, so nothing happens, and the page does not begin again.
    expect(await page.evaluate(() => window.casa.here)).toBe('gym/exercises');
    await expect(field(page)).toBeHidden();
  });

  test('knows somebody who lives elsewhere', async ({ visit, context }) => {
    const page = await visit('', { answers: { 'github.com': () => ({}) } });
    await page.keyboard.press('/');
    await page.keyboard.type('github');
    await expect(fits(page).first()).toContainText('GitHub');
    const other = context.waitForEvent('page');
    await page.keyboard.press('Enter');
    await (await other).waitForURL(/github\.com/);
    expect(address(page)).toBe('/');
  });

  test('says so when there is nothing', async ({ visit }) => {
    const page = await visit();
    await page.keyboard.press('/');
    await page.keyboard.type('zebra');
    await expect(page.getByText('There is nothing like that in here yet.')).toBeVisible();
    await expect(says(page)).toHaveText('There is nothing like that in here yet.');
    await expect(field(page)).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(field(page)).toBeVisible();
  });

  test('says so when the list does not get here, and tries again', async ({ visit, page }) => {
    let gone = true;
    await page.route('**/everything.json', (route) => (gone ? route.abort() : route.fallback()));
    await visit('', { fine: /./ });
    await page.keyboard.press('/');
    await page.keyboard.type('crop');
    await expect(page.getByText('The list did not get here. Is there a connection?')).toBeVisible();
    gone = false;
    // On a busy computer, the next key may still wait for the try that is just failing. The one after that does not.
    await expect(async () => {
      await page.keyboard.press('Backspace');
      await page.keyboard.type('p');
      await expect(fits(page).first()).toContainText('Crop', { timeout: 2000 });
    }).toPass();
  });

  test('has the list as soon as there is a connection again, without anybody writing it once more', async ({ visit, context }) => {
    const page = await visit('', { fine: /./ });
    await context.setOffline(true);
    await page.keyboard.press('/');
    await page.keyboard.type('crop');
    await expect(page.getByText('The list did not get here. Is there a connection?')).toBeVisible();
    await context.setOffline(false);
    await expect(fits(page).first()).toContainText('Crop');
    await page.keyboard.press('Enter');
    await land(page, 'workshop/crop');
  });

  test('costs nothing until somebody looks for something', async ({ visit, page }) => {
    const sent: string[] = [];
    page.on('request', (r) => /everything/.test(r.url()) && sent.push(r.url()));
    await visit('workshop/');
    await rested(page);
    expect(sent).toEqual([]);
    await page.keyboard.press('/');
    await expect.poll(() => sent.length).toBeGreaterThan(0);
  });

  test('is on no page that has no scripts', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    // A key that does nothing would be worse than none.
    for (const id of ['', 'workshop/']) {
      await page.goto(`${baseURL}/${id}`);
      await expect(page.locator('.here')).toBeVisible();
      await expect(page.getByRole('button')).toHaveCount(0);
    }
    // The way to everything else is still there.
    await page.goto(`${baseURL}/`);
    await expect(page.locator('.here').getByRole('link', { name: 'The workshop' })).toBeVisible();
    await context.close();
  });

  test.describe('next to an open book', () => {
    test.use({ viewport: { width: 390, height: 664 } });
    test('leaves the page to the book on a phone', async ({ visit }) => {
      const page = await visit('reading/book/', ways('reading/book'));
      await expect(glass(page)).toBeHidden();
      await page.getByRole('link', { name: 'Back to the reading room' }).click();
      await land(page, 'reading');
      await expect(glass(page)).toBeVisible();
    });
  });

});

test.describe('leafing through the card catalogue', () => {
  test('leads to Crop without a single letter', { tag: '@core' }, async ({ visit }) => {
    const page = await visit();
    await page.keyboard.press('/');
    await expect(front(page, 'Workshop')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(front(page, 'Workshop')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(front(page, 'Workshop')).toHaveAttribute('aria-expanded', 'true');
    await expect(fronts(page)).toHaveCount(1);
    const crop = cards(page).filter({ hasText: /^Crop/ });
    await expect(crop).toContainText('Cut a picture to size.');
    const before = (await cards(page).allInnerTexts()).findIndex((it) => it.startsWith('Crop'));
    for (let i = 0; i <= before; i++) await page.keyboard.press('ArrowDown');
    await expect(crop).toBeFocused();
    await page.keyboard.press('Enter');
    await land(page, 'workshop/crop');
    await expect(field(page)).toBeHidden();
  });

  test('shows every room, and says nothing about the one that wants to be found', async ({ visit }) => {
    const page = await visit();
    await touch(page, 'find');
    // One for each door, one for the library, and one for the exercises.
    await expect(fronts(page)).toHaveCount(doors.length + 2);
    const names = await fronts(page).allInnerTexts();
    const seen: string[] = [];
    for (const name of names) {
      await front(page, name).click();
      await expect(front(page, name)).toHaveAttribute('aria-expanded', 'true');
      for (const it of await cards(page).all()) seen.push(`${await it.getAttribute('href')} ${await it.innerText()}`);
      await page.getByRole('button', { name: 'All the drawers' }).click();
      await expect(fronts(page)).toHaveCount(names.length);
      await expect(front(page, name)).toBeFocused();
    }
    for (const room of doors) for (const { id } of inside[room as keyof typeof inside]) expect(seen.filter((it) => it.startsWith(`/${room}/${id}/ `)), `${room}/${id}`).toHaveLength(1);
    expect(seen.filter((it) => /backroom|back room/i.test(it))).toEqual([]);
    // Whoever knows its name still gets there.
    await field(page).fill('the back room');
    await expect(fits(page).first()).toContainText('The back room');
  });

  test('goes one step back at a time, and makes room for whoever writes something', async ({ visit }) => {
    const page = await visit('gym/');
    await page.keyboard.press('/');
    await expect(front(page, 'Workshop')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await expect(front(page, 'Gym')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('End');
    await expect(cards(page).last()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(front(page, 'Gym')).toBeFocused();
    await expect(cards(page)).toHaveCount(0);
    await page.keyboard.press('ArrowUp');
    await expect(field(page)).toBeFocused();
    // What fits is more important than the drawers.
    await page.keyboard.type('crop');
    await expect(fits(page).first()).toContainText('Crop');
    await expect(fronts(page)).toHaveCount(0);
    await field(page).fill('');
    await front(page, 'Exercises').click();
    await expect(cards(page).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(field(page)).toBeHidden();
    expect(address(page)).toBe('/gym/');
    // All of them are shut again for whoever comes next.
    await page.keyboard.press('/');
    await front(page, 'Exercises').click();
    await page.getByRole('button', { name: 'Never mind' }).click();
    await page.keyboard.press('/');
    await expect(fronts(page)).toHaveCount(doors.length + 2);
  });

  for (const [name, width, height] of [['small phone', 320, 568], ['phone', 390, 664], ['phone on its side', 667, 375]] as const) {
    test.describe(`on a ${name}`, () => {
      test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
      test('needs no more than the window', async ({ visit }) => {
        const page = await visit();
        await touch(page, 'find');
        await expect(front(page, 'Exercises')).toBeVisible();
        const away = page.getByRole('button', { name: 'Never mind' });
        for (const it of [...(await fronts(page).all()), away]) await expect(it).toBeInViewport({ ratio: 1 });
        // A thumb needs some room.
        for (const it of await fronts(page).all()) expect((await it.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        // The drawer with the most in it.
        await front(page, 'Exercises').tap();
        await expect(cards(page).first()).toBeInViewport({ ratio: 1 });
        for (const it of [away, page.getByRole('button', { name: 'All the drawers' })]) await expect(it).toBeInViewport({ ratio: 1 });
        await cards(page).filter({ hasText: 'Wall sit' }).tap();
        await land(page, 'gym/exercises');
        await expect(page.locator('[data-gym=exercises] .move.open')).toContainText('Wall sit');
      });
    });
  }
});

test.describe('the card catalogue in the library', () => {
  test('is where the search begins, and its drawer stays open for as long as somebody is looking', { tag: '@core' }, async ({ visit }) => {
    const page = await visit();
    // Nothing else is in front of the room when somebody comes in.
    await expect(page.locator('.corner > *').filter({ visible: true })).toHaveCount(0);
    await shuts(page);
    // The drawer comes out for whoever reaches for it, and goes back in for whoever does not.
    const { x, y } = await catalogue(page).evaluate((it) => it.getBoundingClientRect().toJSON() as DOMRect);
    await page.mouse.move(x, y);
    await opens(page);
    await expect(catalogue(page).locator('.label')).toHaveCSS('opacity', '1');
    await page.mouse.move(x, 780);
    await shuts(page);
    await touch(page, 'find');
    await expect(field(page)).toBeFocused();
    await page.mouse.move(640, 780);
    await opens(page);
    await page.waitForTimeout(500);
    await opens(page);
    // It found what they were looking for, so it is shut when they come back.
    await page.keyboard.type('crop');
    await expect(fits(page).first()).toContainText('Crop');
    await page.keyboard.press('Enter');
    await land(page, 'workshop/crop');
    await page.goBack();
    await land(page, '');
    await shuts(page);
  });

  test('is the first thing for somebody with a keyboard, and gets it back afterwards', async ({ visit }) => {
    const page = await visit();
    await tab(page);
    await expect(catalogue(page)).toBeFocused();
    await opens(page);
    await page.keyboard.press('Enter');
    await expect(field(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(field(page)).toBeHidden();
    await expect(catalogue(page)).toBeFocused();
    expect(address(page)).toBe('/');
    // The next thing is a door.
    await tab(page);
    await expect(catalogue(page)).not.toBeFocused();
    await shuts(page);
    // The key does the same, and the drawer knows about that as well.
    await page.keyboard.press('/');
    await opens(page);
    await page.keyboard.press('Escape');
    await shuts(page);
  });

  test('is shut when the focus only comes back to it by itself', async ({ visit }) => {
    const page = await visit();
    // That is what Safari does once somebody has closed the search with a finger or a mouse.
    const back = () => catalogue(page).evaluate((it) => {
      it.blur();
      it.focus({ focusVisible: true } as FocusOptions);
      return it.matches(':focus-visible');
    });
    await page.mouse.click(3, 3);
    expect(await back()).toBe(true);
    await page.waitForTimeout(700);
    expect(await open(page)).toBe(0);
    // Whoever has used a key is really there.
    await page.keyboard.press('Shift');
    expect(await back()).toBe(true);
    await opens(page);
  });

  test('does not slide for somebody who does not want things to move', async ({ visit, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit();
    const seen = await catalogue(page).evaluate(async (it, [x, y, z]) => {
      const drawer = window.casa['rooms'].get('')!.stage.scene.children.find((it) => it.position.x === x && it.position.y === y)!;
      const all = new Set<number>();
      for (const kind of ['pointerenter', 'pointerleave']) {
        it.dispatchEvent(new PointerEvent(kind));
        for (let i = 0; i < 12; i++) {
          await new Promise(requestAnimationFrame);
          all.add(Math.round((drawer.position.z - z) * 1000));
        }
      }
      return [...all];
    }, DRAWER.at);
    // Shut, open, and nothing in between.
    expect(seen.sort((a, b) => a - b)).toEqual([0, 340]);
  });

  for (const [name, width, height] of [['small phone', 320, 568], ['phone', 390, 844], ['phone on its side', 844, 390], ['small phone on its side', 667, 375]] as const) {
    test.describe(`on a ${name}`, () => {
      test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
      test('is there without a search for it, and one touch is enough', async ({ visit }) => {
        const page = await visit();
        // Nobody has a key to press there, so the label does not say anything about one.
        await expect(catalogue(page).locator('kbd')).toBeHidden();
        const { x, y } = await catalogue(page).evaluate((it) => it.getBoundingClientRect().toJSON() as DOMRect);
        expect(x).toBeGreaterThan(20);
        expect(x).toBeLessThan(width - 20);
        // A thumb needs some room, and the doors next to it do not take any of that away.
        for (const [dx, dy] of [[0, 0], [-10, 0], [10, 0], [0, -12], [0, 12]] as const) {
          expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest<HTMLElement>('.spot')?.dataset.spot, [x + dx, y + dy]), `${dx}, ${dy}`).toBe('find');
        }
        await page.touchscreen.tap(x, y);
        await expect(field(page)).toBeFocused();
        await opens(page);
        await page.getByRole('button', { name: 'Never mind' }).tap();
        await expect(field(page)).toBeHidden();
        await shuts(page);
      });
    });
  }

  test.describe('shows by itself what it is for', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    test('to somebody who has no mouse, before anything else does', async ({ visit }) => {
      const page = await visit();
      await expect(catalogue(page)).toHaveClass(/hint/, { timeout: 15_000 * PATIENT });
      await expect(page.locator('.here .hint')).toHaveCount(1);
      await expect(catalogue(page)).not.toHaveClass(/hint/, { timeout: 8000 * PATIENT });
      await shuts(page);
    });
  });

  test('leads nowhere by itself', async ({ visit }) => {
    const page = await visit();
    expect(await page.evaluate(() => ['/find/', '/find', '/rules/', '/study/', '/cat/'].map((pathname) => window.casa.where({ pathname })))).toEqual(['', '', 'rules', 'study', '']);
  });

  test.describe('looks right', () => {
    test.use({ drawn: true });
    for (const [name, at] of [['in the shade', '2026-03-21T15:00'], ['when the sun shines on it', '2026-10-16T13:45']] as const) {
      test(name, async ({ visit, page }) => {
        // Nobody walks past in the meantime.
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await visit('', { at });
        await expect(page.locator('.postcard img')).toHaveCount(0);
        await rested(page);
        // While only the drawer moves, only that part of the window gets drawn again. So everything that has changed has to be in
        // there, with its shadow, or some of the old picture stays. A whole new one shows what it should look like.
        const { left, right, top, bottom, differ } = await catalogue(page).evaluate(async (it) => {
          const { casa } = window;
          const gl = casa.renderer.getContext();
          const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
          const picture = () => {
            const all = new Uint8Array(wide * high * 4);
            gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, all);
            return all;
          };
          const next = async () => {
            for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
          };
          const differ: number[] = [];
          const pictures: Uint8Array[] = [];
          for (const kind of ['pointerleave', 'pointerenter', 'pointerleave']) {
            it.dispatchEvent(new PointerEvent(kind));
            await next();
            const some = picture();
            casa.wake();
            await next();
            const whole = picture();
            differ.push(some.reduce((sum, v, i) => sum + Number(Math.abs(v - whole[i]!) > 3), 0));
            pictures.push(whole);
          }
          // Where the drawer has changed anything at all.
          const [shut, out] = pictures as [Uint8Array, Uint8Array];
          let [left, right, top, bottom] = [wide, 0, high, 0];
          for (let i = 0; i < shut.length; i += 4) {
            if (Math.abs(shut[i]! - out[i]!) < 12) continue;
            const [x, y] = [(i / 4) % wide, high - 1 - Math.floor(i / 4 / wide)];
            [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
          }
          return { left: left / wide, right: right / wide, top: top / high, bottom: bottom / high, differ };
        });
        expect(differ).toEqual([0, 0, 0]);
        // It can be seen, and it is where the cabinet is.
        const { x, y, w, h } = await catalogue(page).evaluate((it: HTMLElement) => ({ ...(it.getBoundingClientRect().toJSON() as DOMRect), w: parseFloat(it.style.getPropertyValue('--w')), h: parseFloat(it.style.getPropertyValue('--h')) }));
        expect(right - left).toBeGreaterThan(8 / 1280);
        expect(left * 1280).toBeGreaterThan(x - w / 2);
        expect(right * 1280).toBeLessThan(x + w / 2);
        expect(top * 800).toBeGreaterThan(y - h / 2);
        expect(bottom * 800).toBeLessThan(y + h / 2 + 12);
      });
    }
  });
});

test.describe('the magnifying glass', () => {
  test('is next to the way back, in every room but the library', async ({ visit }) => {
    const page = await visit('rules/', { answers: world });
    // The house rules are in the library, but whoever reads them has their back to the card catalogue.
    await expect(glass(page)).toBeVisible();
    for (const id of rooms) {
      await page.evaluate((to) => void window.casa.go(to), id);
      await land(page, id);
      await expect(glass(page), id || 'library').toBeVisible({ visible: !!id });
      // Two of them would be one too many for whoever has the page read to them.
      await expect(page.getByRole('button', { name: 'Find something' })).toHaveCount(1);
    }
  });

  for (const [name, width, height] of [['computer', 1280, 800], ['small phone', 320, 568]] as const) {
    test(`is one label together with the way back on a ${name}`, async ({ visit, page }) => {
      await page.setViewportSize({ width, height });
      await visit('gym/');
      // However long the name of the room is that somebody came from.
      const all = await page.evaluate(() => {
        const [home, glass] = ['.home', '.lookup'].map((it) => document.querySelector<HTMLElement>(it)!) as [HTMLElement, HTMLElement];
        // Somebody may listen to music at the same time. What is on is on a label as well, and that one is taller.
        const on = document.createElement('div');
        on.className = 'label playing';
        on.style.height = '60px';
        glass.after(on);
        return [...document.querySelectorAll<HTMLElement>('.hall')].map(({ dataset: { name } }) => {
          home.textContent = `Back to ${name}`;
          const [a, b] = [home.getBoundingClientRect(), glass.getBoundingClientRect()];
          return { name, top: b.top - a.top, bottom: b.bottom - a.bottom, over: a.right - b.left, right: b.right, wide: b.width };
        });
      });
      expect(all).toHaveLength(rooms.length);
      for (const { name, top, bottom, over, right, wide } of all) {
        expect(Math.abs(top), name).toBeLessThan(0.5);
        expect(Math.abs(bottom), name).toBeLessThan(0.5);
        // The line between them belongs to both.
        expect(over, name).toBeCloseTo(7, 0);
        expect(right, name).toBeLessThan(width);
        expect(wide, name).toBeGreaterThan(44);
      }
    });
  }

  test('leaves no gap where it is not', async ({ visit }) => {
    const left = (page: Page, what: string) => page.evaluate((what) => {
      const on = document.createElement('div');
      on.className = 'label playing';
      document.querySelector('.corner')!.append(on);
      return document.querySelector(what)!.getBoundingClientRect().x;
    }, what);
    // What is on begins in the library where the way back begins in all the other rooms.
    const there = await left(await visit('gym/'), '.home');
    expect(await left(await visit(), '.playing')).toBe(there);
  });

  test('shows all of the frame around it to somebody with a keyboard', async ({ visit }) => {
    const page = await visit('gym/');
    await tab(page);
    await expect(page.getByRole('link', { name: 'Back to the library' })).toBeFocused();
    const on = (x: number, y: number) => page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('.home, .lookup')?.className, [x, y]);
    const it = (await glass(page).boundingBox())!;
    // Where the two lie on top of each other is whoever has the frame.
    expect(await on(it.x + 3, it.y + it.height / 2)).toContain('home');
    await tab(page);
    await expect(glass(page)).toBeFocused();
    expect(await on(it.x + 3, it.y + it.height / 2)).toContain('lookup');
    await expect(glass(page)).toHaveCSS('clip-path', 'none');
  });
});
