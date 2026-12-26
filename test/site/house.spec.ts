import sharp from 'sharp';
import { rooms } from './addresses';
import { address, expect, land, PATIENT, photo, tab, test, touch } from './kit';
import { world } from './world';

test.describe('walking around', () => {
  for (const room of rooms.slice(1)) {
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
      await expect(page).toHaveTitle('Tardis');
    });
  }

  test('with nothing but a keyboard', { tag: '@core' }, async ({ visit }) => {
    const page = await visit();
    const said: (string | undefined)[] = [];
    for (let i = 0; i < 14; i++) {
      await tab(page);
      said.push(await page.evaluate(() => (document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.textContent!).trim()));
    }
    expect(said.slice(0, 13)).toEqual(['The shelf', 'The pop-up book', 'The television', 'The workshop', 'The gym', 'The music room', 'The finance room', 'The planetarium', 'The reading room', 'The games room', 'House rules', 'GitHub', 'LinkedIn']);
    expect(said[13]).toMatch(/^It is 15:00 in Lisbon/);

    await page.locator('.here [data-spot="shelf"]').focus();
    await page.keyboard.press('Enter');
    await land(page, 'shelf');
    await expect(page.locator('#shelf-title')).toBeFocused();
    await page.keyboard.press('Escape');
    await land(page, '');
    // Whoever steps back is where they were.
    await expect(page.locator('.here [data-spot="shelf"]')).toBeFocused();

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
    const page = await visit();
    await touch(page, 'shelf');
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await land(page, '');
    expect(address(page)).toBe('/');
    // Two at once: the last one counts.
    await page.evaluate(() => {
      for (const id of ['shelf', 'tv', 'book']) document.querySelector<HTMLElement>(`[data-spot="${id}"]`)!.click();
    });
    await land(page, 'book');
    await expect(page.locator('.place.here')).toHaveCount(1);
    await expect(page.locator('.place.here')).toHaveClass(/book/);
  });

  test('for somebody who does not want things to move', async ({ visit, page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit('', { answers: world });
    const from = Date.now();
    await page.evaluate(() => window.casa.go('shelf'));
    await land(page, 'shelf');
    expect(Date.now() - from).toBeLessThan(1000 * PATIENT);
    for (const id of ['', 'music', 'music/records', 'music/player', 'gym/workout', 'workshop/pdf', 'finance/stocks', 'games/pool', 'games/pinball', 'planetarium/sky', 'planetarium/missions']) {
      await page.evaluate((to) => window.casa.go(to), id);
      await land(page, id);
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
});

/** Of the door to the games room, only the upper half shows. The television is in front of the rest. */
const BEHIND: Record<string, string> = { games: 'tv' };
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
          return { id: it.dataset.spot!, middle: at(x, y), top: at(x, y - parseFloat(it.style.getPropertyValue('--h')) * 0.38) };
        });
      });
      touched += all.length;
      for (const { id, middle, top } of all) {
        // Words at the bottom may lie over something. They lead to the same places.
        if (middle) expect(middle, id).toBe(BEHIND[id] ?? id);
        if (BEHIND[id]) expect(top).toBe(id);
      }
    }
    // On a phone, some of them are further to the side.
    expect(touched).toBeGreaterThan(12);
  });
}

test.describe('the light', () => {
  test.use({ drawn: true });
  for (const room of rooms) {
    // Nobody would see the stars if it were not night under the dome all day long.
    const always = room === 'planetarium';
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
      const [noon, night] = [await look('2026-06-21T13:00'), await look('2026-12-23T02:00')];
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
