import type { Browser, Page } from '@playwright/test';
import { things as study } from '../../src/study/pages';
import { doors, rooms } from './addresses';
import { tone } from './files';
import { expect, land, test, touch } from './kit';
import { world } from './world';

/**
 * How long things take, and whether they move smoothly. `pnpm test:speed` runs these, on a computer that has
 * got a graphics card. Whatever else that computer has to do can only make things slower, so everything gets three
 * tries, and the best one counts. The limits are about twice as much as it takes on a laptop from 2020.
 *
 * What can be counted instead of timed is in `thrift.spec.ts`.
 */
const TRIES = 3;
const CHRISTMAS = '2026-12-24T19:00';

/** Tries until it is good enough. If it never is, the best try says how far off it was. */
async function best<T extends Record<string, number>>(limits: T, attempt: () => Promise<T>): Promise<T> {
  const over = (it: T) => Math.max(...Object.keys(limits).map((k) => it[k]! / limits[k]!));
  let top: T | undefined;
  for (let i = 0; i < TRIES; i++) {
    const it = await attempt();
    if (!top || over(it) < over(top)) top = it;
    if (over(top) <= 1) break;
  }
  return top!;
}
/** Says what it took, and complains if that was too much. */
function check<T extends Record<string, number>>(what: string, it: T, limits: T): void {
  const said = Object.entries(it).map(([k, v]) => `${k} ${v.toFixed(0)} of ${limits[k]}`).join(', ');
  test.info().annotations.push({ type: 'took', description: `${what}: ${said}` });
  console.log(`      ${what}: ${said}`);
  for (const [k, v] of Object.entries(it)) expect.soft(v, `${what}, ${k}`).toBeLessThanOrEqual(limits[k]!);
}

/* Loading ---------------------------------------------------------------------------------------- */

/** Somebody who has never been here before, with a computer so many times slower than this one, and so many megabits a second. */
interface Visitor {
  slower: number;
  megabits: number;
  width: number;
  height: number;
}
/** Milliseconds until there is something to see, and until it is alive. */
async function arrives(browser: Browser, base: string, path: string, { slower, megabits, width, height }: Visitor): Promise<{ seen: number; alive: number }> {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const chrome = await context.newCDPSession(page);
  const speed = megabits * 125_000;
  await chrome.send('Network.enable');
  // Nobody gets asked for prices.
  await chrome.send('Network.setBlockedURLs', { urls: ['https://*'] });
  await chrome.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: speed, uploadThroughput: speed });
  await chrome.send('Emulation.setCPUThrottlingRate', { rate: slower });
  await page.addInitScript(() => {
    const took = (window.took = { seen: 0, alive: 0 });
    // The page hands its postcard over as soon as it has one. Chrome says when that has really been painted.
    let card: HTMLElement;
    Object.defineProperty(window, 'postcard', {
      get: () => card,
      set: (it: HTMLElement) => {
        it.setAttribute('elementtiming', 'postcard');
        card = it;
      },
    });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { renderTime: number; loadTime: number })[]) took.seen ||= e.renderTime || e.loadTime;
    }).observe({ type: 'element', buffered: true });
    new MutationObserver(() => {
      if (document.querySelector('.casa.ready')) took.alive ||= performance.now();
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.goto(`${base}/${path}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.took.alive && window.took.seen, null, { timeout: 60_000 });
  const took = await page.evaluate(() => window.took);
  await context.close();
  return took;
}

test.describe('a first visit', () => {
  test.slow();
  const laptop: Visitor = { slower: 4, megabits: 20, width: 1280, height: 800 };
  const phone: Visitor = { slower: 6, megabits: 8, width: 390, height: 844 };
  for (const room of rooms)
    for (const [name, who, limits] of [
      ['an old laptop', laptop, { seen: 800, alive: 3500 }],
      ['a slow phone', phone, { seen: 1000, alive: 5500 }],
    ] as const)
      test(`to the ${room || 'library'} on ${name}`, async ({ browser, baseURL }) => {
        check(`milliseconds`, await best(limits, () => arrives(browser, baseURL!, room, who)), limits);
      });
  // On no other day is there so much in the library.
  test('to the library on a slow phone, on Christmas Eve', async ({ browser, baseURL }) => {
    const limits = { seen: 1000, alive: 5500 };
    check('milliseconds', await best(limits, () => arrives(browser, baseURL!, `?at=${CHRISTMAS}`, phone)), limits);
  });
});

/* Moving ----------------------------------------------------------------------------------------- */

/** How long there was between two pictures, in the middle and at its worst, while somebody does something. */
async function pictures(page: Page, during: () => Promise<unknown>): Promise<{ middle: number; slow: number; stuck: number }> {
  await page.evaluate(() => {
    const at: number[] = [];
    let on = true;
    const next = (now: number) => {
      at.push(now);
      if (on) requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
    window.stop = () => {
      on = false;
      return at.slice(1).map((t, i) => t - at[i]!).sort((a, b) => a - b);
    };
  });
  await during();
  const all = await page.evaluate(() => window.stop());
  // The middle one, the one that 95 of 100 are quicker than, and the worst of all.
  return { middle: all[all.length >> 1]!, slow: all[Math.floor(all.length * 0.95)]!, stuck: all.at(-1)! };
}
/** Sixty a second, with one left out here and there. */
const SMOOTH = { middle: 17.5, slow: 34, stuck: 120 };
/** Whoever comes into a room for the first time has a door to look at while the rest of it arrives. */
const FIRST = { middle: 17.5, slow: 50, stuck: 200 };

test.describe('moves smoothly', () => {
  test.slow();
  const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000);
  const go = async (page: Page, id: string) => {
    await page.evaluate((id) => window.casa.go(id), id);
    await land(page, id);
  };

  test('the library, with somebody standing in it', async ({ visit, page }) => {
    await visit('');
    await wait(page, 2);
    check('ms a picture', await best(SMOOTH, () => pictures(page, () => wait(page, 3))), SMOOTH);
  });

  test('the library on Christmas Eve, with somebody standing in it, and the way to the rules and back', async ({ visit, page }) => {
    await visit('', { at: CHRISTMAS });
    await wait(page, 4);
    check('ms a picture', await best(SMOOTH, () => pictures(page, () => wait(page, 3))), SMOOTH);
    await go(page, 'rules');
    check('on the way, ms a picture', await best(SMOOTH, () => pictures(page, async () => {
      await go(page, '');
      await go(page, 'rules');
    })), SMOOTH);
  });

  for (const id of ['rules', ...doors])
    test(`the way to the ${id} and back`, async ({ visit, page }) => {
      const first = await best(FIRST, async () => {
        await visit('', { answers: world });
        // Somebody looks around for a moment before they go anywhere.
        await wait(page, 4);
        return pictures(page, () => touch(page, id).then(() => land(page, id)));
      });
      check('the first time, ms a picture', first, FIRST);
      const again = await best(SMOOTH, () => pictures(page, async () => {
        await go(page, '');
        await go(page, id);
      }));
      check('after that, ms a picture', again, SMOOTH);
    });

  test('the way through the bookcase and back', async ({ visit, page }) => {
    const first = await best(FIRST, async () => {
      await visit('games');
      await wait(page, 4);
      return pictures(page, () => touch(page, 'backroom').then(() => land(page, 'backroom')));
    });
    check('the first time, ms a picture', first, FIRST);
    check('after that, ms a picture', await best(SMOOTH, () => pictures(page, async () => {
      await go(page, 'games');
      await go(page, 'backroom');
    })), SMOOTH);
  });

  for (const { id, name } of study)
    test(`from the study to ${name.replace('The', 'the')} and back`, async ({ visit, page }) => {
      await visit('study');
      await wait(page, 3);
      check('ms a picture', await best(SMOOTH, () => pictures(page, async () => {
        await go(page, `study/${id}`);
        await go(page, 'study');
      })), SMOOTH);
    });

  test.describe('on a screen as large as they get', () => {
    test.use({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 2 });
    test('the way to the workshop and back', async ({ visit, page }) => {
      await visit('');
      await wait(page, 4);
      // This is where it finds out how much the graphics card can take.
      await go(page, 'workshop');
      await go(page, '');
      const back = await best(FIRST, () => pictures(page, async () => {
        await go(page, 'workshop');
        await go(page, '');
      }));
      check('after that, ms a picture', back, FIRST);
    });
  });

  test('a whole day', async ({ visit, page }) => {
    await visit('');
    await wait(page, 3);
    check('ms a picture', await best(SMOOTH, () => pictures(page, async () => {
      await page.evaluate(() => window.casa.wholeDay());
      await wait(page, 6);
    })), SMOOTH);
  });

  test('the pages of the book', async ({ visit, page }) => {
    await visit('study/book');
    await wait(page, 3);
    const turns = async () => {
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) {
        await page.keyboard.press(key);
        await wait(page, 1);
      }
    };
    check('ms a picture', await best(SMOOTH, () => pictures(page, turns)), SMOOTH);
  });

  test('the pages of a book that somebody reads', async ({ visit, page }) => {
    await visit('reading/book');
    await wait(page, 3);
    const turns = async () => {
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) {
        await page.keyboard.press(key);
        await wait(page, 1);
      }
    };
    check('ms a picture', await best(SMOOTH, () => pictures(page, turns)), SMOOTH);
  });

  test('the crate, when somebody goes through all of it', async ({ visit, page }) => {
    await visit('music/records');
    await wait(page, 2);
    const digs = async () => {
      for (const key of ['End', 'Home', 'ArrowRight', 'ArrowRight', 'Home']) {
        await page.keyboard.press(key);
        await wait(page, 0.6);
      }
    };
    check('ms a picture', await best(SMOOTH, () => pictures(page, digs)), SMOOTH);
  });

  test('a record that plays', async ({ visit, page }) => {
    await visit('music/records');
    const sheet = page.locator('[data-music=records]');
    await sheet.locator('.drop:not(.slim) input').setInputFiles([tone('a.wav', { seconds: 90, loud: 0.01 })]);
    await expect(sheet.locator('.covers .white')).toHaveAttribute('style', /blob:/);
    await sheet.getByRole('link', { name: 'Put it on' }).click();
    await land(page, 'music/player');
    await expect.poll(() => page.evaluate(() => window.deck.state.down), { timeout: 20_000 }).toBe(true);
    await wait(page, 1);
    check('ms a picture', await best(SMOOTH, () => pictures(page, () => wait(page, 3))), SMOOTH);
  });

  test('the coach, all the way through a workout', async ({ visit, page }) => {
    await visit('gym/workout');
    await page.locator('[data-gym=workout]').getByRole('button', { name: 'Start' }).click();
    await wait(page, 1);
    check('ms a picture', await best(SMOOTH, () => pictures(page, () => wait(page, 6))), SMOOTH);
  });
});

/* Answering --------------------------------------------------------------------------------------- */

/** Has the page write down how long it takes until somebody sees that they have pressed something. */
const feel = (page: Page) => page.addInitScript(() => {
  window.felt = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries() as (PerformanceEntry & { interactionId: number })[]) if (e.interactionId) window.felt.push(e.duration);
  }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
});
const felt = async (page: Page, act: () => Promise<unknown>) => {
  await page.evaluate(() => void (window.felt.length = 0));
  await act();
  await page.waitForTimeout(400);
  // What was quicker than one picture does not get counted at all.
  return { longest: Math.max(16, ...(await page.evaluate(() => window.felt))) };
};

test('answers at once when somebody touches something', async ({ visit, page }) => {
  test.slow();
  await feel(page);
  await visit('workshop/random', { answers: world });
  // The very first press on a page takes 50 of them, even if there is nothing on it but a button.
  const limits = { longest: 120 };
  const tool = page.locator('[data-tool=random]');
  check('a key on a sheet, ms', await best(limits, () => felt(page, () => tool.getByRole('button', { name: 'Draw' }).click())), limits);
  check('the way back, ms', await best(limits, async () => {
    await page.evaluate(() => window.casa.go('workshop/random'));
    await land(page, 'workshop/random');
    return felt(page, () => page.keyboard.press('Escape'));
  }), limits);
  await land(page, 'workshop');
  check('a thing in the room, ms', await best(limits, async () => {
    await page.evaluate(() => window.casa.go('workshop'));
    await land(page, 'workshop');
    return felt(page, () => touch(page, 'workshop/lock'));
  }), limits);
});

// Without any preparation, the page stands still for 350 to 1100 ms.
for (const [path, name] of [['gym/workout', 'Start'], ['music/player', 'Play']] as const) {
  test(`does not stand still for its first sound (${path})`, async ({ playwright, baseURL }) => {
    const { channel, launchOptions } = test.info().project.use;
    const limits = { longest: 300 };
    check('the first press, ms', await best(limits, async () => {
      // Loudspeakers stay awake for as long as the browser is open. So this has to be another one every time.
      const fresh = await playwright.chromium.launch({ channel, ...launchOptions });
      const page = await fresh.newPage({ viewport: { width: 1280, height: 800 } });
      await feel(page);
      await page.goto(`${baseURL}/${path}`);
      await page.waitForSelector('.casa.ready', { state: 'attached' });
      await page.waitForTimeout(2500);
      const it = await felt(page, () => page.locator('.place.here').getByRole('button', { name, exact: true }).click());
      await fresh.close();
      return it;
    }), limits);
  });
}
