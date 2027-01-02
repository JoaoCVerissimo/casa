import sharp from 'sharp';
import { DOOR, DOORS, WALL } from '../../src/casa/house';
import { person } from '../../src/data/profile';
import { doors, inside, pages, rooms } from './addresses';
import { address, expect, land, PATIENT, photo, tab, test, touch } from './kit';
import { world } from './world';

test.describe('walking around', () => {
  for (const room of doors) {
    test(`through the door to the ${room} and back`, { tag: '@core' }, async ({ visit }) => {
      const page = await visit('', { answers: world });
      await touch(page, room);
      await land(page, room);
      expect(address(page)).toBe(`/${room}/`);
      await expect(page).toHaveTitle(room === 'music' ? /music/i : new RegExp(room, 'i'));
      // Only the place somebody stands in can be touched, and heard by a screen reader.
      await expect(page.locator('.place:visible')).toHaveCount(1);
      await expect(page.locator('.place:visible')).not.toHaveAttribute('inert', /.*/);
      await page.locator('.home').click();
      await land(page, '');
      expect(address(page)).toBe('/');
      await expect(page).toHaveTitle(`The library, ${person.name}`);
    });
  }

  test('with nothing but a keyboard', { tag: '@core' }, async ({ visit }) => {
    const page = await visit();
    const said: (string | undefined)[] = [];
    for (let i = 0; i < 16; i++) {
      await tab(page);
      said.push(await page.evaluate(() => (document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!).trim()));
    }
    expect(said.slice(0, 15)).toEqual(['Find something/', 'The workshop', 'The gym', 'The music room', 'The finance room', 'The planetarium', 'The reading room', 'The games room', 'The study', 'The kitchen', 'House rules', 'The key', 'The morning paper', 'GitHub', 'LinkedIn']);
    expect(said[15]).toMatch(/^It is 15:00 in Lisbon/);

    await page.locator('.here [data-spot="rules"]').focus();
    await page.keyboard.press('Enter');
    await land(page, 'rules');
    await expect(page.getByRole('heading', { name: 'House rules' })).toBeFocused();
    await page.keyboard.press('Escape');
    await land(page, '');
    // Whoever steps back is where they were.
    await expect(page.locator('.here [data-spot="rules"]')).toBeFocused();

    await page.locator('.here [data-spot="workshop"]').focus();
    await page.keyboard.press('Enter');
    await land(page, 'workshop');
    await page.locator('.here [data-to="workshop/random"]').focus();
    await page.keyboard.press('Enter');
    await land(page, 'workshop/random');
    await page.keyboard.press('Escape');
    await land(page, 'workshop');
    await expect(page.locator('.here [data-to="workshop/random"]')).toBeFocused();
    await page.keyboard.press('Escape');
    await land(page, '');
    await expect(page.locator('.here [data-spot="workshop"]')).toBeFocused();
  });

  test('with the buttons of the browser', async ({ visit }) => {
    const page = await visit();
    for (const id of ['gym', 'gym/exercises']) {
      await page.evaluate((to) => window.casa.go(to), id);
      await land(page, id);
    }
    await page.goBack();
    await land(page, 'gym');
    await page.goBack();
    await land(page, '');
    await page.goForward();
    await land(page, 'gym');
    await page.goForward();
    await land(page, 'gym/exercises');
    expect(address(page)).toBe('/gym/exercises/');
  });

  test('from one room straight into another', async ({ visit }) => {
    const page = await visit('gym/diary/');
    await page.evaluate(() => window.casa.go('music/records'));
    await land(page, 'music/records');
    expect(address(page)).toBe('/music/records/');
    // Escape leads up one step at a time, whatever way somebody came.
    await page.keyboard.press('Escape');
    await land(page, 'music');
    await page.keyboard.press('Escape');
    await land(page, '');
  });

  test('for somebody who changes their mind', async ({ visit }) => {
    const page = await visit('study/');
    await touch(page, 'study/shelf');
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await land(page, 'study');
    expect(address(page)).toBe('/study/');
    // Two at once: the last one counts.
    await page.evaluate(() => {
      for (const id of ['shelf', 'tv', 'book']) document.querySelector<HTMLElement>(`[data-spot="study/${id}"]`)!.click();
    });
    await land(page, 'study/book');
    await expect(page.locator('.place.here')).toHaveCount(1);
    await expect(page.locator('.place.here')).toHaveClass(/book/);
  });

  test('for somebody who turns around on the way to a place, or before the first door', async ({ visit }) => {
    const page = await visit('gym/');
    /** Sets out, and changes its mind as soon as the camera is on its way. Says in which rooms the camera was, and which of them were there to see. */
    const back = (to: string, home: string) => page.evaluate(async ([to, home]) => {
      const { casa } = window;
      const next = () => new Promise(requestAnimationFrame);
      void casa.go(to!);
      while (casa.here !== to) await next();
      // Only a few pictures, because on a slow computer that is already some of the way.
      for (let i = 0; i < 4; i++) await next();
      void casa.go(home!);
      const seen: [z: number, rooms: string[]][] = [];
      do {
        await next();
        seen.push([casa['pose'].at.z, casa['seen'].map((it) => it.id)]);
      } while (casa.here !== home || casa.flying);
      return { seen, pace: casa.pace };
    }, [to, home]);
    // The gym draws less often while somebody works out, and only then.
    expect((await back('gym/workout', 'gym')).pace).toBe(0);
    await land(page, 'gym');
    await page.evaluate(() => void window.casa.go(''));
    await land(page, '');
    for (const to of ['music', 'backroom']) {
      const { seen } = await back(to, '');
      await land(page, '');
      // They never got as far as the wall.
      for (const [z, rooms] of seen) {
        expect(z).toBeGreaterThan(WALL.front);
        expect(rooms[0]).toBe('');
      }
    }
  });

  test('in even steps, even if the page has something else to do before each of them', async ({ visit, page }) => {
    await page.addInitScript(() => {
      window.seen = [];
      const next = window.requestAnimationFrame.bind(window);
      let [turn, before, gone] = [0, 0, 0];
      window.requestAnimationFrame = (then) =>
        next((t) => {
          // Up to four milliseconds, and never the same twice in a row.
          const until = performance.now() + ((turn++ * 2) % 5);
          while (performance.now() < until);
          then(t);
          const now = window.casa?.['flight']?.gone ?? 0;
          if (now === gone) return;
          // How far off this step was, in milliseconds. After a picture that takes very long, everybody waits.
          if (gone && now && t - before < 90) window.seen.push(Math.abs(now - gone - (t - before)));
          [before, gone] = [t, now];
        });
    });
    await visit('');
    await page.evaluate(() => window.casa.go('music'));
    await land(page, 'music');
    const off = await page.evaluate(() => window.seen);
    expect(off.length).toBeGreaterThan(20);
    expect(Math.max(...off)).toBeLessThan(0.01);
  });

  test('for somebody who does not want things to move', async ({ visit, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('', { answers: world });
    const from = Date.now();
    await page.evaluate(() => window.casa.go('rules'));
    await land(page, 'rules');
    expect(Date.now() - from).toBeLessThan(1000 * PATIENT);
    for (const id of ['', 'study', 'study/shelf', 'study/tv', 'study/cv', 'music', 'music/records', 'music/player', 'gym/workout', 'workshop/pdf', 'finance/stocks', 'games/pool', 'games/pinball', 'planetarium/sky', 'planetarium/missions']) {
      await page.evaluate((to) => window.casa.go(to), id);
      await land(page, id);
    }
  });
});

test.describe('whoever turns their phone', () => {
  test.use({ viewport: { width: 402, height: 714 }, hasTouch: true });
  /**
   * On an iPhone, a window first says that it has another size, and only a moment later whether that makes it a narrow one.
   * Until then, a question that somebody has kept gets the old answer. No other browser does that, so this one has to pretend.
   */
  const late = () => {
    const ask = window.matchMedia.bind(window);
    window.matchMedia = (what) => {
      const real = ask(what);
      const it = Object.assign(new EventTarget(), { media: what, matches: real.matches });
      real.addEventListener('change', ({ matches }) => setTimeout(() => {
        it.matches = matches;
        it.dispatchEvent(new MediaQueryListEvent('change', { matches, media: what }));
      }, 50));
      return it as unknown as MediaQueryList;
    };
  };
  // What happens to somebody in the middle of a room is in `library.spec.ts`.
  const all = Map.groupBy(pages.filter((it) => it && !(it in inside)), (it) => (it.includes('/') ? it.split('/')[0]! : 'the library'));
  for (const [room, places] of all)
    test(`and turns it back sees what they saw before, everywhere in ${room}`, async ({ visit, page }) => {
      await page.addInitScript(late);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await visit(room in inside ? `${room}/` : '', { answers: world });
      const view = () => page.evaluate(async () => {
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
        const { casa } = window;
        const { at, lens, shift } = casa['view'](casa.here);
        return { narrow: casa.stacked, at: at.toArray(), eye: [lens, ...shift].map((n) => Number(n.toFixed(4))) };
      });
      const go = async (id: string) => {
        await page.evaluate((to) => window.casa.go(to), id);
        await land(page, id);
        return view();
      };
      // All of it first, because whoever turns their phone in one place turns it in all of them.
      const before = new Map<string, Awaited<ReturnType<typeof view>>>();
      for (const id of places) before.set(id, await go(id));
      for (const [id, { at: [x, y, z], eye }] of before) {
        await go(id);
        await page.setViewportSize({ width: 874, height: 402 });
        await expect.poll(async () => (await view()).narrow, { message: `${id}, on its side` }).toBe(false);
        await page.setViewportSize({ width: 402, height: 714 });
        await expect.poll(async () => (await view()).eye, { message: id }).toEqual(eye);
        // In the gym, somebody walks around the coach.
        const { at } = await view();
        expect(Math.hypot(at[0]! - x!, at[1]! - y!, at[2]! - z!), `steps away in ${id}`).toBeLessThan(0.5);
      }
    });
});

test.describe('the clock', () => {
  test('shows the time in Lisbon', async ({ visit }) => {
    const winter = await visit('', { at: '2026-12-23T18:30:00Z' });
    await expect(winter.locator('.here .clock')).toHaveAttribute('aria-label', /^It is 18:30 in Lisbon/);
    // In summer it is an hour later there than in Greenwich.
    const summer = await visit('', { at: '2026-06-21T11:05:00Z' });
    await expect(summer.locator('.here .clock')).toHaveAttribute('aria-label', /^It is 12:05 in Lisbon/);
  });

  test('plays a whole day, and stops where it began', async ({ visit }) => {
    test.slow();
    const page = await visit('', { at: '2026-06-21T12:00' });
    const bright = () => page.evaluate(() => window.casa.light.night);
    const now = await bright();
    await page.locator('.here .clock').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => window.casa.hurrying)).toBe(true);
    await expect.poll(bright, { timeout: 20_000 * PATIENT, intervals: [100] }).toBeGreaterThan(0.95);
    await expect.poll(() => page.evaluate(() => window.casa.hurrying), { timeout: 30_000 * PATIENT }).toBe(false);
    await expect.poll(bright).toBeCloseTo(now, 2);
  });
});

test.describe('the walls', () => {
  test.use({ drawn: true });
  for (const room of rooms) {
    test(`of the ${room || 'library'} have no holes in them`, async ({ visit, page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await visit(room && `${room}/`, { answers: world });
      // Behind the walls there is nothing. While somebody reaches for a door, there is the room behind it, and its windows
      // once shone through a slit above the shelves. So nothing gets painted black, and then white: whatever changes is a hole.
      const holes = await page.evaluate(() => {
        const { casa } = window;
        const { renderer } = casa as unknown as { renderer: import('three').WebGLRenderer };
        const inside = casa as unknown as { seen: { stage: { scene: import('three').Scene } }[]; aimed(room: unknown): import('three').Camera; view(id: string): unknown; pose: unknown; here: string; look: { x: number; y: number } };
        const [room] = inside.seen as [(typeof inside.seen)[0]];
        const gl = renderer.getContext();
        // Twice as fine as the screen: a slit can be thinner than a dot, and then it depends on the window whether it shows.
        renderer.setDrawingBufferSize(innerWidth, innerHeight, 2);
        const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
        const picture = (nothing: number) => {
          renderer.setClearColor(nothing, 1);
          renderer.render(room.stage.scene, inside.aimed(room));
          const all = new Uint8Array(wide * high * 4);
          gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, all);
          return all;
        };
        const found: string[] = [];
        // With the head turned as far as it goes to either side.
        for (const [x, y] of [[-1, 1], [1, -1]] as const) {
          Object.assign(inside.look, { x, y });
          inside.pose = inside.view(inside.here);
          const [black, white] = [picture(0x000000), picture(0xffffff)];
          let many = 0;
          let first = '';
          for (let i = 0; i < black.length; i += 4) {
            if (white[i]! - black[i]! < 6) continue;
            if (!many++) first = `${(i / 4) % wide}, ${high - 1 - Math.floor(i / 4 / wide)}`;
          }
          // Where two boards just touch, a computer without a graphics card rounds a dot away now and then. A slit is a row of them.
          if (many > 2) found.push(`${many} dots, one of them at ${first}`);
        }
        return found;
      });
      expect(holes).toEqual([]);
    });
  }

  test('keep the rooms behind them out of the library', async ({ visit, page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // In summer the evening sun is low, and shines right through the games room towards the library.
    await visit('', { at: '2026-06-21T19:30', answers: world });
    for (const [id, { x, y }] of Object.entries(DOORS)) {
      // Whoever reaches for a door sees the room behind it, but only through the door. The sky around the games room once
      // came right through the wall, and stood next to the stairs. So the library gets painted without that room, and then with it.
      await page.locator(`.here [data-spot="${id}"]`).dispatchEvent('pointerenter');
      await page.waitForFunction(() => (window.casa as unknown as { seen: unknown[] }).seen.length === 2, null, { timeout: 30_000 * PATIENT });
      const strangers = await page.evaluate((corners) => {
        const casa = window.casa as unknown as {
          renderer: import('three').WebGLRenderer; peek: { id: string; until: number }; stale: boolean;
          look: Record<'x' | 'y' | 'tx' | 'ty', number>; seen: unknown[]; aimed(room: unknown): import('three').Camera; paint(passed: number): number;
        };
        const gl = casa.renderer.getContext();
        const [wide, high] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
        const picture = (behind: boolean) => {
          casa.peek.until = behind ? Infinity : 0;
          casa.stale = true;
          casa.paint(0);
          const all = new Uint8Array(wide * high * 4);
          gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, all);
          return all;
        };
        // Nothing else moves in between.
        const now = performance.now();
        performance.now = () => now;
        const found: string[] = [];
        for (const [x, y] of [[-1, 1], [1, -1]] as const) {
          Object.assign(casa.look, { x, y, tx: x, ty: y });
          const [without, both] = [picture(false), picture(true)];
          const camera = casa.aimed(casa.seen[0]);
          const [[left, low], [right, top]] = corners.map((it) => {
            const { x, y } = camera.position.clone().set(...it).project(camera);
            return [((x + 1) / 2) * wide, ((y + 1) / 2) * high];
          }) as [[number, number], [number, number]];
          let [many, through] = [0, 0];
          let first = '';
          for (let i = 0; i < both.length; i += 4) {
            if (Math.max(...[0, 1, 2].map((k) => Math.abs(both[i + k]! - without[i + k]!))) < 6) continue;
            const [px, py] = [(i / 4) % wide, Math.floor(i / 4 / wide)];
            if (px > left - 2 && px < right + 2 && py > low - 2 && py < top + 2) {
              through++;
              continue;
            }
            if (!many++) first = `${px}, ${high - 1 - py}`;
          }
          if (many > 2) found.push(`${many} dots, one of them at ${first}`);
          if (through < 100) found.push(`only ${through} dots of the room itself`);
        }
        delete (performance as { now?: () => number }).now;
        return found;
      }, [[x - DOOR.wide / 2, y, WALL.front], [x + DOOR.wide / 2, y + DOOR.high, WALL.front]] as [number, number, number][]);
      expect.soft(strangers, id).toEqual([]);
      await page.locator(`.here [data-spot="${id}"]`).dispatchEvent('pointerleave');
    }
  });
});

for (const [name, width, height] of [['wide window', 1280, 720], ['phone', 390, 844]] as const) {
  test(`whatever somebody touches on a ${name} is what they get, and not what is behind it`, async ({ page, visit }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    let touched = 0;
    for (const room of rooms) {
      await visit(room && `${room}/`, { answers: world });
      const all = await page.evaluate(() => {
        const at = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.spot')?.dataset.spot;
        return [...document.querySelectorAll<HTMLElement>('.here .spot[data-spot]')].flatMap((it) => {
          const { x, y } = it.getBoundingClientRect();
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return [];
          return { id: it.dataset.spot!, middle: at(x, y) };
        });
      });
      touched += all.length;
      // Words at the bottom may lie over something. They lead to the same places.
      for (const { id, middle } of all) if (middle) expect(middle, id).toBe(id);
    }
    // On a phone, some of them are further to the side.
    expect(touched).toBeGreaterThan(12);
  });
}

test.describe('the light', () => {
  test.use({ drawn: true });
  for (const room of rooms) {
    // Nobody would see the stars if it were not night under the dome all day long. And the back room has no windows.
    const always = room === 'planetarium' || room === 'backroom';
    test(`in the ${room || 'library'} ${always ? 'is the same at any time' : 'comes from the sky by day, and from the lamps at night'}`, async ({ visit, page }) => {
      // It is about the light, so nobody has to walk about in it. A computer without a graphics card would take forever.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const look = async (at: string) => {
        await visit(room && `${room}/`, { at, answers: world });
        await expect(page.locator('.postcard img')).toHaveCount(0);
        const picture = await photo(page);
        // On GitHub this has gone wrong once, and nobody had seen the picture.
        await test.info().attach(at, { body: picture, contentType: 'image/png' });
        const { channels } = await sharp(picture).stats();
        const [r, g, b] = channels.map((c) => c.mean) as [number, number, number];
        return { bright: (r + g + b) / 3, blue: b / r };
      };
      const [noon, night] = [await look('2026-06-21T13:00'), await look('2026-12-03T02:00')];
      if (always) expect(Math.abs(noon.bright / night.bright - 1)).toBeLessThan(0.1);
      else expect(noon.blue).toBeGreaterThan(night.blue * 1.04);
      // Eyes get used to both of them. Nothing is ever black, and nothing blinds anybody.
      for (const { bright } of [noon, night]) {
        expect(bright).toBeGreaterThan(24);
        expect(bright).toBeLessThan(120);
      }
    });
  }
});

test.describe('with half the dots, there may be half a row of them', () => {
  test.use({ drawn: true, viewport: { width: 1500, height: 680 } });
  test('and nothing gets drawn where there is no picture', async ({ visit }) => {
    const page = await visit('');
    const seen = await page.evaluate(async () => {
      const { casa } = window;
      const gl = casa.renderer.getContext();
      const seen = new Set<string>();
      const look = () => seen.add(`${[...(gl.getParameter(gl.VIEWPORT) as Int32Array)].slice(2)} in ${gl.drawingBufferWidth},${gl.drawingBufferHeight}`);
      look();
      casa['sharp']['share'] = Math.SQRT1_2;
      casa['sharp']['settled'] = true;
      await casa.go('gym');
      while (casa.flying) {
        look();
        await new Promise(requestAnimationFrame);
      }
      return [...seen];
    });
    // 1060.66 and 480.83 of them.
    expect(seen).toContain('1060,480 in 1060,480');
    expect(seen.filter((it) => it.split(' in ')[0] !== it.split(' in ')[1])).toEqual([]);
  });
});
