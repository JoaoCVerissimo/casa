import type { Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { rooms, type Room } from './addresses';
import { expect, hold, land, PATIENT, rested, test } from './kit';
import { ways, world } from './world';

/**
 * What makes the house quick and smooth, in numbers that are the same on every computer: how much it sends for,
 * what it draws when nothing moves, and what it leaves lying around. How long all of that takes is in `speed.spec.ts`.
 */

const called = (id: string) => id || 'library';

/** Counts what the page asks the graphics card for. */
async function count(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const all = (window.asked = { draws: 0, shaders: 0, area: 0, pictures: 0 });
    const gl = WebGL2RenderingContext.prototype;
    let [cut, box, screen] = [false, 1, true];
    const { enable, disable, scissor, bindFramebuffer, linkProgram } = gl;
    gl.enable = function (what) {
      if (what === this.SCISSOR_TEST) cut = true;
      enable.call(this, what);
    };
    gl.disable = function (what) {
      if (what === this.SCISSOR_TEST) cut = false;
      disable.call(this, what);
    };
    gl.scissor = function (x, y, w, h) {
      box = (w * h) / (this.drawingBufferWidth * this.drawingBufferHeight);
      scissor.call(this, x, y, w, h);
    };
    gl.bindFramebuffer = function (what, to) {
      if (what !== this.READ_FRAMEBUFFER) screen = !to;
      bindFramebuffer.call(this, what, to);
    };
    gl.linkProgram = function (it) {
      all.shaders++;
      linkProgram.call(this, it);
    };
    // How much of the window is drawn in one go, at the most.
    let most = 0;
    const drawn = () => {
      all.draws++;
      if (!screen) return;
      if (!most) requestAnimationFrame(() => (all.pictures++, (all.area += most), (most = 0)));
      most = Math.max(most, cut ? Math.min(1, box) : 1);
    };
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'] as const) {
      const draw = gl[name] as (...all: number[]) => void;
      Object.assign(gl, {
        [name](this: WebGL2RenderingContext, ...how: number[]) {
          drawn();
          draw.apply(this, how);
        },
      });
    }
  });
}
const asked = (page: Page) => page.evaluate(() => ({ ...window.asked }));
/** Every place somebody can go to in a room. Doors lead somewhere else. */
const places = async (page: Page, room: string): Promise<string[]> => {
  const all = await page.locator(`[data-room="${room}"] .spot[data-spot]:not([target])`).evaluateAll((all: HTMLElement[]) => all.map((a) => a.dataset.spot!));
  return all.filter((id) => !(rooms as string[]).includes(id));
};
const go = async (page: Page, id: string) => {
  await page.evaluate((id) => window.casa.go(id), id);
  await land(page, id);
};
/** Waits until the room behind a door can be seen. */
const opens = (page: Page, door: string) => expect.poll(() => page.evaluate(() => window.casa['seen'].at(-1)!.id), { timeout: 15_000 * PATIENT }).toBe(door);
/** What the graphics card had to do in the next seconds: how many windows a second it filled, how many things it drew, and in how many pictures. */
async function busy(page: Page, seconds: number): Promise<{ windows: number; draws: number; pictures: number }> {
  const [a, from] = [await asked(page), Date.now()];
  await page.waitForTimeout(seconds * 1000);
  const [b, long] = [await asked(page), (Date.now() - from) / 1000];
  return { windows: (b.area - a.area) / long, draws: b.draws - a.draws, pictures: b.pictures - a.pictures };
}

/**
 * What a visitor has to wait for, in thousands of bytes, the way a server sends them. Whoever needs more than this
 * should have a good reason, and raise it. Everything else can come once the room is there.
 * The reading room brings along what opens a book, or somebody would have to wait twice for the first one.
 */
const SENT: Record<Room, number> = { '': 850, workshop: 590, gym: 700, music: 780, finance: 800, planetarium: 750, reading: 610, games: 790, study: 625, kitchen: 610, backroom: 710 };

test.describe('a visitor only waits for what the room needs', { tag: '@core' }, () => {
  for (const room of rooms)
    test(called(room), async ({ visit, page }) => {
      const all: Promise<{ url: string; size: number }>[] = [];
      page.on('response', (r) => {
        const url = new URL(r.url()).pathname;
        // Every server packs what is written in letters. This one does not, so it is done here.
        const size = (b: Buffer) => (/html|css|javascript|json|svg/.test(r.headers()['content-type'] ?? '') ? gzipSync(b).length : b.length);
        all.push(r.body().then((b) => ({ url, size: size(b) }), () => ({ url, size: 0 })));
      });
      await visit(room, ways(room));
      const got = (await Promise.all([...all])).sort((a, b) => b.size - a.size);
      const sum = Math.round(got.reduce((n, it) => n + it.size, 0) / 1000);
      expect(sum, `The largest of them: ${got.slice(0, 6).map((it) => `${it.url} ${Math.round(it.size / 1000)}`).join(', ')}`).toBeLessThan(SENT[room]);
      // Some browsers only use what has been sent for ahead of time if they like the way it was done.
      const urls = got.map((it) => it.url);
      expect(urls.filter((url, i) => urls.indexOf(url) !== i), 'what was sent for twice').toEqual([]);
    });
});

test('a book comes without the letters of other alphabets', { tag: '@core' }, async ({ visit, page }) => {
  const sent: string[] = [];
  page.on('request', (r) => r.url().includes('.woff2') && sent.push(new URL(r.url()).pathname.replace(/.*\/|\..*/g, '')));
  await visit('reading/book/', { hash: 'a-christmas-carol' });
  await expect.poll(() => page.evaluate(() => window.pages?.reader?.pages ?? 0), { timeout: 15_000 * PATIENT }).toBeGreaterThan(0);
  await page.locator('.volume').getByRole('button', { name: 'The letters' }).click();
  await page.locator('.volume').getByRole('radio', { name: 'Sturdy', exact: true }).check();
  await page.waitForTimeout(500);
  expect(sent.length).toBeGreaterThan(2);
  expect(sent.filter((name) => !/^(eb-garamond|besley)-latin-wght-/.test(name))).toEqual([]);
  // The hyphen at the end of a line is not in those, unless somebody says which one to take.
  expect(await page.locator('.volume .text p').first().evaluate((p) => getComputedStyle(p).getPropertyValue('hyphenate-character') || getComputedStyle(p).getPropertyValue('-webkit-hyphenate-character'))).toBe('"-"');
});

test('somebody who walks around does not get sent what is there already', async ({ page }) => {
  // This one does not `visit`, because then Chrome would not keep anything. Nobody in the workshop asks a stranger.
  const sent: string[] = [];
  const line = await page.context().newCDPSession(page);
  await line.send('Network.enable');
  line.on('Network.responseReceived', ({ response: { url, fromDiskCache } }) => {
    if (!fromDiskCache && url.startsWith('http')) sent.push(new URL(url).pathname);
  });
  await page.goto('/workshop/');
  await expect(page.locator('.casa')).toHaveClass(/\bready\b/, { timeout: 30_000 * PATIENT });
  const all = await places(page, 'workshop');
  expect(all.length).toBeGreaterThan(5);
  // The more tools there are, the longer the walk.
  test.setTimeout(test.info().timeout + all.length * 3000 * PATIENT);
  for (const id of [...all, 'workshop', ...all]) await go(page, id);
  expect(sent.filter((url, i) => sent.indexOf(url) !== i)).toEqual([]);
});

test.describe('nothing gets drawn', () => {
  test.describe('when nothing moves', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    for (const room of rooms)
      test(called(room), async ({ visit, page }) => {
        test.slow();
        await count(page);
        await visit(room, ways(room));
        for (const id of [room, ...(await places(page, room))]) {
          await go(page, id);
          await page.waitForTimeout(1200);
          // The clock on the television goes on, but only that. And once in a while the light has changed.
          // If it ticks twice within a second, and the light changes as well, that is too much. But not two seconds in a row.
          const { windows } = await busy(page, 1);
          expect(windows < 2.5 ? windows : (await busy(page, 2)).windows, `at ${called(id)}`).toBeLessThan(2.5);
        }
      });
  });

  test('when nobody is looking', async ({ visit, page }) => {
    await count(page);
    // A room that has just opened keeps a computer without a graphics card busy, sometimes for seconds. So this one waits.
    await visit('reading', ways('reading'));
    const burns = () => expect.poll(async () => (await busy(page, 1)).pictures, { message: 'the fire', timeout: 15_000 * PATIENT }).toBeGreaterThan(2);
    await burns();
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(300);
    expect((await busy(page, 2)).draws).toBe(0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await burns();
  });

  test('when it is as dark as a minute ago, unless there are stars to see', async ({ visit, page }) => {
    await count(page);
    /** How many windows get drawn in the next four minutes. They go by quickly. */
    const minutes = async () => {
      const before = (await asked(page)).area;
      for (let i = 0; i < 4; i++) {
        await page.evaluate(() => {
          window.casa['frozen'] += 60_000;
          window.casa.next();
        });
        await page.waitForTimeout(400);
      }
      return (await asked(page)).area - before;
    };
    const during = async (room: Room, at: string) => {
      await visit(room, { ...ways(room), at });
      await page.waitForTimeout(3000);
      // Somebody has just come in, so the light is set once more.
      await minutes();
      return minutes();
    };
    expect(await during('music', '2026-12-21T17:10'), 'at dusk').toBeGreaterThan(3.9);
    expect(await during('music', '2026-12-21T23:00'), 'at night').toBeLessThan(0.5);
    expect(await during('planetarium', '2026-12-21T23:00'), 'under the stars').toBeGreaterThan(3.9);
  });
});

/**
 * How many windows a second get drawn while somebody stands there and does nothing. Sixty would be all of it, all
 * the time. A cat, an owl and a clock are small, and so is a coach at the other end of the room. A fire never rests.
 */
test.describe('only what moves is drawn again', () => {
  const MOST: Record<Room, number> = { '': 6, workshop: 0.5, gym: 18, music: 0.5, finance: 0.5, planetarium: 0.5, reading: 10, games: 0.5, study: 0.5, kitchen: 0.5, backroom: 0.5 };
  for (const room of rooms)
    test(called(room), async ({ visit, page }) => {
      await count(page);
      await visit(room, ways(room));
      await page.waitForTimeout(3000);
      expect((await busy(page, 4)).windows).toBeLessThan(MOST[room]);
      if (room !== 'gym') return;
      // The coach gets tired of it when nothing happens.
      await page.waitForTimeout(12_000);
      expect((await busy(page, 2)).windows).toBeLessThan(0.5);
    });

  for (const [room, door] of [['', 'music'], ['games', 'backroom']] as const)
    test(`also while a hand rests on the door from the ${called(room)} to the ${door}`, async ({ visit, page }) => {
      await count(page);
      await visit(room, ways(room));
      await hold(page, door);
      await opens(page, door);
      // Until the door stands still, and the head as well.
      await page.waitForTimeout(3000);
      expect((await busy(page, 4)).windows).toBeLessThan(MOST[room]);
      // And once they let go, there has to be a picture with the door shut.
      await page.mouse.move(2, 2);
      await expect.poll(() => page.evaluate(() => window.casa['shown'])).toBe(room);
    });

  test('and a television that somebody has left on rests until they are back', async ({ visit, page }) => {
    test.slow();
    await count(page);
    // A page with something on it that flashes.
    await visit('study/tv', { ...ways('study/tv'), hash: '500' });
    await expect(page.locator('.tv')).toHaveClass(/\bon\b/);
    const flashes = () => expect.poll(async () => (await busy(page, 2)).windows, { timeout: 20_000 * PATIENT }).toBeGreaterThan(1);
    await go(page, 'study');
    await page.waitForTimeout(3000);
    await flashes();
    await go(page, 'music');
    await page.waitForTimeout(3000);
    expect((await busy(page, 4)).windows).toBeLessThan(MOST.music);
    await go(page, 'study');
    await page.waitForTimeout(3000);
    await flashes();
  });

  test('but the room behind an open book is only a picture of it', async ({ visit, page }) => {
    await count(page);
    await visit('study/book');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(3000);
    const open = await busy(page, 3);
    expect(open.pictures, 'the pages move').toBeGreaterThan(20);
    /** How much there is to do for one picture when the room has to be drawn as well. */
    const whole = await page.evaluate(async () => {
      let most = 0;
      window.casa.wake();
      for (let i = 0; i < 4; i++) {
        const { draws } = window.asked;
        await new Promise((done) => requestAnimationFrame(done));
        most = Math.max(most, window.asked.draws - draws);
      }
      return most;
    });
    // The book itself moves, so that is drawn every time. If the room was as well, there would be no difference.
    expect(whole - open.draws / open.pictures).toBeGreaterThan(10);
  });

  /** And whatever is not drawn again has to be what would have been there. */
  test.describe('without leaving anything behind', () => {
    test.use({ drawn: true });
    // Behind two of these doors something moves all the time.
    const doors = [['', 'reading'], ['', 'gym'], ['games', 'backroom']] as const;
    for (const [room, door] of [...[...rooms, 'study/book'].map((id) => [id, ''] as const), ...doors])
      test(called(room) + (door && `, with a hand on the door to the ${door}`), async ({ visit, page }) => {
        // On GitHub it has that much time already.
        test.slow(!process.env.CI);
        await visit(room, ways(room as Room));
        if (door) {
          await hold(page, door);
          await opens(page, door);
        }
        if (room === 'study/book') await page.keyboard.press('ArrowRight');
        // A television that is on is one more thing that moves. One that only flickers as a hint never looks the same twice.
        if (room === 'study') {
          // Nobody has to see the way there, and without a graphics card it would take minutes.
          const walks = (yes: boolean) => page.evaluate((still) => void Object.assign(window.casa, { still }), !yes);
          await walks(false);
          await go(page, 'study/tv');
          await page.waitForTimeout(4000);
          await go(page, 'study');
          await walks(true);
        }
        await page.evaluate(() => window.casa['hints'].enough());
        for (let i = 0; i < (process.env.CI ? 2 : 4); i++) {
          await page.waitForTimeout(3000);
          const off = await page.evaluate(async () => {
            const { casa } = window;
            const drawn = async () => {
              // On a slow computer, the last picture may still be on its way.
              for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
              await new Promise((done) => setTimeout(done, 200));
            };
            const scene = document.querySelector<HTMLCanvasElement>('.scene')!;
            const look = () => {
              const it = Object.assign(document.createElement('canvas'), { width: scene.width, height: scene.height });
              const pen = it.getContext('2d', { willReadFrequently: true })!;
              pen.drawImage(scene, 0, 0);
              return pen.getImageData(0, 0, it.width, it.height).data;
            };
            // Everybody freezes. What the window shows now should be the same as a new picture of all of it.
            const things = [...casa['things'].values()];
            const moves = things.map((it) => it.update);
            for (const it of things) it.update = () => false;
            await drawn();
            const before = look();
            casa.wake();
            await drawn();
            const after = look();
            things.forEach((it, i) => (it.update = moves[i]));
            casa.wake();
            let many = 0;
            for (let i = 0; i < before.length; i += 4) many += Number(Math.max(Math.abs(before[i]! - after[i]!), Math.abs(before[i + 1]! - after[i + 1]!), Math.abs(before[i + 2]! - after[i + 2]!)) > 6);
            return many;
          });
          expect(off, 'pixels that were out of date').toBeLessThan(60);
        }
      });
  });
});

/**
 * A new shader takes the graphics card so long that everybody can see it stop. So all of them are there before anything
 * moves. And because somebody who has never been here waits for every single one, whole rooms share theirs, see `lit.ts`.
 */
const SHADERS = 14;

test.describe('every shader is ready before somebody moves', () => {
  for (const room of rooms)
    test(called(room), async ({ visit, page }) => {
      test.slow();
      await count(page);
      await visit(room, ways(room));
      // What is far away can wait until there is nothing else to do.
      await rested(page);
      await page.waitForTimeout(500);
      const { shaders } = await asked(page);
      expect(shaders, 'how many there are').toBeLessThanOrEqual(SHADERS);
      for (const id of await places(page, room)) {
        await go(page, id);
        await page.waitForTimeout(300);
        expect((await asked(page)).shaders - shaders, `new ones at ${called(id)}`).toBe(0);
        await go(page, room);
      }
    });
});

/** It fills most of the window, and the walls in front of it leave a few hundredths of that. Whatever is painted over was painted for nothing. */
test.describe('the town outside', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('is painted once everything in front of it is there', async ({ visit, page }) => {
    test.slow();
    await visit('gym', ways('gym'));
    for (const room of ['gym', 'workshop', 'music', 'finance', 'games', 'study']) {
      await go(page, room);
      await page.waitForTimeout(300);
      const after = await page.evaluate((room) => {
        const { opaque } = window.casa.renderer.renderLists.get(window.casa['rooms'].get(room)!.stage.scene, 0);
        const town = opaque.findIndex(({ material }) => 'uWalls' in ((material as { uniforms?: object }).uniforms ?? {}));
        return town < 0 ? 'there is none' : opaque.length - 1 - town;
      }, room);
      expect(after, `how many solid things come after it in the ${room}`).toBe(0);
    }
  });
});

/** A flight is the only time when every picture is a new one. On some computers that is too much, see `sharp.ts`. */
test('when pictures keep coming late, they are coarser on the way, and sharp again at the end of it', async ({ visit, page }) => {
  await page.addInitScript(() => {
    // A graphics card that needs 60 milliseconds for all of it, and less when there is less to draw.
    const next = window.requestAnimationFrame;
    window.requestAnimationFrame = (then) =>
      next(() => {
        const wide = document.querySelector<HTMLCanvasElement>('.scene')!.width / (innerWidth * devicePixelRatio);
        setTimeout(() => then(performance.now()), window.casa?.flying ? 60 * wide ** 2 : 0);
      });
  });
  await visit('');
  const wide = () => page.locator('.scene').evaluate((it: HTMLCanvasElement) => it.width);
  const full = await wide();
  const seen = await page.evaluate(async () => {
    const { casa } = window;
    const scene = document.querySelector<HTMLCanvasElement>('.scene')!;
    const seen = [scene.width];
    await casa.go('gym');
    while (casa.flying) {
      if (scene.width !== seen.at(-1)) seen.push(scene.width);
      await new Promise((done) => setTimeout(done, 5));
    }
    return seen;
  });
  await land(page, 'gym');
  expect(await wide()).toBe(full);
  // In one step, and never with fewer than half the dots. Whoever sees a house fall apart on their way gets dizzy.
  const [first, coarse, ...more] = seen;
  expect(first).toBe(full);
  expect(coarse! / full).toBeCloseTo(Math.SQRT1_2, 2);
  expect(more.filter((it) => it !== full)).toEqual([]);
});

test('on a phone that saves its battery, and only shows 30 pictures a second, all of them are sharp', async ({ visit, page }) => {
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window);
    let last = 0;
    const slowly = (then: FrameRequestCallback): number => next((t) => (t - last < 30 ? slowly(then) : (setTimeout(() => (last = t)), then(t))));
    window.requestAnimationFrame = slowly;
  });
  await visit('');
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(async () => {
    const { casa } = window;
    const scene = document.querySelector<HTMLCanvasElement>('.scene')!;
    const seen = new Set([scene.width]);
    for (const to of ['gym', '']) {
      await casa.go(to);
      while (casa.flying) {
        seen.add(scene.width);
        await new Promise((done) => setTimeout(done, 5));
      }
    }
    return [...seen];
  });
  test.skip(await page.evaluate(() => window.casa['sharp'].slow), 'this computer is slower than that');
  expect(seen).toHaveLength(1);
});

/** Without a graphics card there may be two pictures a second, and nobody wants to wait for a hundred of them. See `patience.ts`. */
test('when every picture takes half a second, a walk still takes no longer than it should', async ({ visit, page }) => {
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame;
    window.requestAnimationFrame = (then) => next(() => setTimeout(() => then(performance.now()), 500));
  });
  await visit('');
  const long = await page.evaluate(async () => {
    const { casa } = window;
    await casa.enter('music');
    const from = performance.now();
    await casa.go('music');
    while (casa.here !== 'music' || casa.flying) await new Promise((done) => setTimeout(done, 20));
    return performance.now() - from;
  });
  // The way there takes three seconds, and there is one picture that everybody waits for. If they waited for all of them, it would be sixteen.
  expect(long).toBeLessThan(process.env.CI ? 12_000 : 8000);
});

test.describe('nothing stays behind when somebody has left', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('neither on the graphics card nor on the page', async ({ visit, page }) => {
    test.slow();
    await visit('', { answers: world });
    const left = () => page.evaluate(() => ({ ...window.casa.renderer.info.memory, elements: document.querySelectorAll('*').length }));
    const all: Awaited<ReturnType<typeof left>>[] = [];
    for (let i = 0; i < 4; i++) {
      for (const room of rooms) for (const id of [room, ...(await places(page, room)), room]) await go(page, id);
      await go(page, '');
      await page.waitForTimeout(500);
      all.push(await left());
    }
    // The first time around, everything arrives, and whatever is late comes the second time. After that, nothing should.
    expect(all[3], JSON.stringify(all)).toEqual(all[2]);
  });
});
