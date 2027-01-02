import type { Locator, Page } from '@playwright/test';
import { address, drag, expect, land, PATIENT, SILENCE, test } from './kit';
import { NIGHT, silent, space } from './space';
import { youtube } from './youtube';

const sheet = (page: Page, id: string) => page.locator(`[data-planetarium=${id}]`);
const there = { at: NIGHT, answers: space() };
/** Where it is, once it does not move any more. */
async function settled(it: Locator): Promise<{ x: number; y: number }> {
  let at = { x: NaN, y: NaN };
  await expect(async () => {
    const { x, y, width, height } = (await it.boundingBox())!;
    const was = at;
    at = { x: x + width / 2, y: y + height / 2 };
    expect(Math.hypot(at.x - was.x, at.y - was.y)).toBeLessThan(0.5);
  }).toPass({ intervals: [250], timeout: 9000 * PATIENT });
  return at;
}

test.describe('launches', () => {
  const launches = (page: Page) => sheet(page, 'launches');

  test('counts down to the next one', async ({ visit }) => {
    const page = await visit('', { answers: space(new Date().toISOString()) });
    // Whoever gives the house a time of its own stops all clocks. Here, they have to go on.
    await page.goto('/planetarium/launches/');
    const count = launches(page).locator('.count');
    // It starts in 83 minutes, and on a slow computer the page takes some of them to get here.
    await expect(count).toHaveText(/^T− 01:[12]\d:\d\d$/);
    const before = await count.innerText();
    await expect(count).not.toHaveText(before);
  });

  test('stops the clock when somebody stops the countdown', async ({ visit }) => {
    // Ten minutes before it starts.
    const answers = space(new Date(Date.now() - 73 * 60_000).toISOString());
    let held = false;
    const library = (url: URL) => {
      const all = answers['ll.thespacedevs.com']!(url) as { results: { name: string; status?: object }[] };
      return { results: all.results.map((l) => (held && l.name.endsWith('A Telescope') ? { ...l, status: { id: 5 } } : l)) };
    };
    const page = await visit('', { answers: { ...answers, 'll.thespacedevs.com': library } });
    await page.goto('/planetarium/launches/');
    const it = launches(page);
    await expect(it.locator('.one .state')).toHaveText('Ready to go');
    await expect(it.locator('.count')).toHaveText(/^T− 00:0\d:\d\d$/);
    held = true;
    // Six minutes go by. An answer about some other day would still be good enough then.
    await page.evaluate(() => {
      const name = 'asked:launches coming 2';
      const kept = JSON.parse(localStorage.getItem(name)!) as { at: number };
      localStorage.setItem(name, JSON.stringify({ ...kept, at: kept.at - 6 * 60_000 }));
    });
    await it.getByRole('radio', { name: 'Just flown' }).check();
    await it.getByRole('radio', { name: 'Coming up' }).check();
    await expect(it.locator('.one .state')).toHaveText('On hold');
    const stopped = await it.locator('.count').innerText();
    expect(stopped).toMatch(/^T− 00:0\d:\d\d$/);
    await page.waitForTimeout(2500);
    await expect(it.locator('.count')).toHaveText(stopped);
  });

  test('says what is known about the ones that come', async ({ visit }) => {
    const page = await visit('planetarium/launches/', there);
    const it = launches(page);
    await expect(it.locator('.one h3')).toHaveText('A Telescope');
    await expect(it.locator('.one .state')).toHaveText('Ready to go');
    await expect(it.locator('.count')).toHaveText('T− 01:23:00');
    await expect(it.locator('.one dl')).toContainText('Falcon 9, SpaceX');
    await expect(it.locator('.one dl')).toContainText('B1095, on flight number 10. It is supposed to come back (A Ship).');
    await it.getByText('What happens when').click();
    await expect(it.locator('.steps tr')).toHaveText(['−35:00Prop LoadStart of loading', '0:00Liftoff', '+2:26MECOThe main engines stop']);
    // The others, with what is known about them. Nobody means midnight when they only know the day. What has flown is not among them.
    await expect(it.getByRole('heading', { name: 'And after that' })).toBeVisible();
    await expect(it.locator('.flights li')).toHaveText([/Nobody says what it isLong March 2C, CASCSaturday 26 December$/, /Many SatellitesStarship, SpaceXSaturday 2 January .* · On hold/]);
    await it.getByRole('radio', { name: 'NASA' }).check();
    await expect(it.locator('.one h3')).toHaveText('A Telescope');
    await expect(it.locator('.flights li')).toHaveCount(0);
  });

  test('opens another one, and says what became of the last ones', async ({ visit }) => {
    const page = await visit('planetarium/launches/', there);
    const it = launches(page);
    await it.locator('.flights button', { hasText: 'Many Satellites' }).click();
    await expect(it.locator('.one h3')).toHaveText('Many Satellites');
    await expect(it.locator('.one .state')).toHaveText('On hold');
    await expect(it.getByRole('heading', { name: 'The others' })).toBeVisible();
    await it.getByRole('radio', { name: 'Just flown' }).check();
    await expect(it.locator('.one h3')).toHaveText('A Late One');
    await expect(it.locator('.one .state')).toHaveText('Nobody has said yet how it went');
    await it.locator('.flights button', { hasText: 'A Large One' }).click();
    await expect(it.locator('.one .state')).toHaveText('It worked');
    await expect(it.locator('.one dl')).toContainText('Booster 23, on its first flight. It came back (The Tower).');
    await it.getByRole('radio', { name: 'NASA' }).check();
    await expect(it.locator('.one')).toBeHidden();
    await expect(it.getByText('None of the last 5 is theirs.')).toBeVisible();
  });

  test('goes back up at once for whoever would rather not see things move', async ({ visit }) => {
    const page = await visit('planetarium/launches/', there);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await launches(page).getByRole('radio', { name: 'Just flown' }).check();
    const [before, after] = await launches(page).locator('.flights button').last().evaluate((it: HTMLElement) => {
      const place = it.closest('.place')!;
      it.scrollIntoView();
      const was = place.scrollTop;
      it.click();
      return [was, place.scrollTop];
    });
    expect(before).toBeGreaterThan(50);
    expect(after).toBe(0);
  });

  test('plays a film, but never somebody’s copy of it', async ({ visit }) => {
    const { answers, sent } = youtube({ 'film-offans': { title: 'A Large One flies', by: 'Somebody in the Dunes', seconds: 300 } });
    const page = await visit('planetarium/launches/', { at: NIGHT, answers: { ...space(), ...answers } });
    const it = launches(page);
    await it.getByRole('radio', { name: 'Just flown' }).check();
    await it.locator('.flights button', { hasText: 'A Large One' }).click();
    await expect(it.getByRole('link', { name: 'Their own film is on x.com' })).toHaveAttribute('href', 'https://x.com/i/broadcasts/1');
    // YouTube hears nothing before somebody wants to see something.
    expect(sent).toEqual([]);
    await it.getByRole('button', { name: 'Watch it again' }).click();
    await expect.poll(() => page.evaluate(() => window.tube?.now?.id)).toBe('film-offans');
    await it.getByRole('button', { name: 'Take it away' }).click();
    await expect(it.locator('iframe')).toHaveCount(0);
    // And it stops when somebody leaves.
    await it.getByRole('button', { name: 'Watch it again' }).click();
    await expect(it.locator('iframe')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await land(page, 'planetarium');
    await expect(it.locator('iframe')).toHaveCount(0);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
    test('a film stays between the lines of the sheet', async ({ visit }) => {
      const { answers } = youtube({ 'film-offans': { title: 'A Large One flies', by: 'Somebody in the Dunes', seconds: 300 } });
      const page = await visit('planetarium/launches/', { at: NIGHT, answers: { ...space(), ...answers } });
      const it = launches(page);
      await it.getByRole('radio', { name: 'Just flown' }).check();
      await it.locator('.flights button', { hasText: 'A Large One' }).tap();
      await it.getByRole('button', { name: 'Watch it again' }).tap();
      const { x, width, height } = (await it.locator('iframe').boundingBox())!;
      expect(x).toBeGreaterThan(9);
      expect(x + width).toBeLessThan(381);
      expect(height).toBeGreaterThanOrEqual(200);
    });
  });

  test('says so when the library does not answer', async ({ visit }) => {
    const page = await visit('planetarium/launches/', { at: NIGHT, answers: silent('ll.thespacedevs.com'), fine: SILENCE });
    await expect(launches(page).getByText('The Launch Library does not answer.')).toBeVisible();
    await expect(launches(page).locator('.one')).toBeHidden();
  });
});

test.describe('what goes around the earth', () => {
  const orbit = (page: Page) => sheet(page, 'orbit');

  test('follows the space station, and knows when to look up', async ({ visit }) => {
    const page = await visit('planetarium/orbit/', there);
    const it = orbit(page);
    await expect(it.locator('h3.over')).toHaveText('Right now above the Urals');
    await expect(it.locator('.figures')).toContainText('27,600 km/h');
    await expect(it.locator('.figures')).toContainText('93 minutes');
    // Worked out here, and checked against another tracker once.
    await expect(it.locator('.passes li')).toHaveCount(8);
    await expect(it.locator('.passes li').first()).toContainText('Thursday 24 December, 07:15');
    await it.getByLabel('Looking up from').selectOption('Tokyo');
    await expect(it.locator('.passes li').first()).not.toContainText('Thursday 24 December, 07:15');
    await expect(it.getByText('It can be seen from Tokyo')).toBeVisible();
    await expect(it.locator('.crew li')).toHaveText(['SomebodyNASA, since 14 July', 'Somebody ElseESA, since 1 October']);
    await expect(it.getByRole('heading', { name: '2 people up there' })).toBeVisible();
  });

  test('lets the time run, and the globe turn', async ({ visit }) => {
    const page = await visit('planetarium/orbit/', there);
    const it = orbit(page);
    await expect(it.locator('h3.over')).toHaveText(/^Right now/);
    await it.getByRole('radio', { name: 'Ten minutes' }).check();
    await expect(it.locator('h3.over')).toHaveText(/^0[1-9]:\d\d: above /);
    const first = await it.locator('h3.over').innerText();
    await expect(it.locator('h3.over')).not.toHaveText(first);
    await it.getByRole('radio', { name: 'As it is' }).check();
    await expect(it.locator('h3.over')).toHaveText(/^Right now/);
    const back = it.getByRole('button', { name: 'Turn the globe back to it' });
    await expect(back).toBeHidden();
    await drag(page, { x: 300, y: 400 }, { x: 420, y: 380 });
    await back.click();
    await expect(back).toBeHidden();
  });

  test('shows the others as well', async ({ visit }) => {
    const page = await visit('planetarium/orbit/', there);
    const it = orbit(page);
    await it.getByRole('radio', { name: 'Tiangong' }).check();
    await expect(it.getByText('The Chinese space station.')).toBeVisible();
    await expect(it.locator('.figures')).toContainText('92 minutes');
    await it.getByRole('radio', { name: 'Hubble' }).check();
    await expect(it.locator('.figures')).toContainText('94 minutes');
    await it.getByRole('radio', { name: 'The new ones' }).check();
    // By the launch that took them up there, also if that was before the last few. The numbers are the catalogue's.
    await expect(it.getByLabel('Launch').locator('option')).toHaveText(['A Small One (2 objects)', 'A Dozen (one object)', 'A Parcel (one object)', 'An Older One (one object)']);
    await it.getByLabel('Follow').selectOption('CENTISPACE-7 02');
    await expect(it.getByText('CENTISPACE-7 02 is number 101752 in the catalogue.')).toBeVisible();
    // With only one of them, there is nothing to choose.
    await it.getByLabel('Launch').selectOption('A Parcel (one object)');
    await expect(it.getByLabel('Follow')).toBeHidden();
  });

  test('finds what a launch has taken up there, and notices a wrong number', async ({ visit }) => {
    const page = await visit('planetarium/launches/', there);
    const from = async (name: string) => {
      await sheet(page, 'launches').getByRole('radio', { name: 'Just flown' }).check();
      await sheet(page, 'launches').locator('.flights button', { hasText: name }).click();
      const where = sheet(page, 'launches').getByRole('link', { name: 'Where is it now?' });
      // The page glides back up first, and whoever presses the button on the way there lets go of it next to it.
      await settled(where);
      await where.click();
      await land(page, 'planetarium/orbit');
    };
    await from('A Parcel');
    expect(address(page)).toBe('/planetarium/orbit/#2026-289');
    await expect(orbit(page).getByText('KUIPER-00736 is number 101717 in the catalogue.')).toBeVisible();
    // This one has no number yet, but only one path fits.
    await page.goBack();
    await land(page, 'planetarium/launches');
    await from('A Small One');
    await expect(orbit(page).getByText('CENTISPACE-7 01 is number 101751 in the catalogue.')).toBeVisible();
    await page.goBack();
    await land(page, 'planetarium/launches');
    await from('A Large One');
    await expect(orbit(page).getByText('The Launch Library thinks that A Large One got the number 2026-291. But whatever has that number does not come by where that one took off')).toBeVisible();
  });

  test('gets the station from somebody else when CelesTrak does not answer', async ({ visit }) => {
    const line1 = '1 25544U 98067A   26357.51045748  .00004187  00000+0  81399-4 0  9998';
    const line2 = '2 25544  51.6328  83.0428 0006747 159.0065 201.1202 15.49964450601107';
    const page = await visit('planetarium/orbit/', { at: NIGHT, answers: { ...silent('celestrak.org'), 'api.wheretheiss.at': () => ({ line1, line2, tle_timestamp: 1798027503 }) }, fine: SILENCE });
    await expect(orbit(page).locator('h3.over')).toHaveText('Right now above the Urals');
    await orbit(page).getByRole('radio', { name: 'Hubble' }).check();
    await expect(orbit(page).getByText('CelesTrak does not answer')).toBeVisible();
  });

  test('looks from wherever somebody is, if they want to tell', async ({ visit, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 41.5454, longitude: -8.4265 });
    const page = await visit('planetarium/orbit/', there);
    await orbit(page).getByLabel('Looking up from').selectOption('Where I am');
    await expect(orbit(page).getByText('It can be seen from where you are')).toBeVisible();
    // Only roughly, and only here.
    expect(await page.evaluate(() => localStorage.getItem('planetarium:ground'))).toBe('{"name":"Where I am","lat":41.5,"lon":-8.4}');
  });
});

test.describe('the news', () => {
  test('is a paper, with everybody’s name under it', async ({ visit }) => {
    const page = await visit('planetarium/news/', there);
    const it = sheet(page, 'news');
    await expect(it.locator('.stories li')).toHaveCount(7);
    await expect(it.locator('.stories li').first()).toHaveText('A rocket lands on its tailThe Daily Orbit, an hour agoThis is what happened, number 1.');
    await expect(it.locator('.stories a').first()).toHaveAttribute('href', 'https://example.com/1');
    await expect(it.locator('.stories a').first()).toHaveAttribute('rel', /noopener/);
    await it.getByRole('radio', { name: 'The universe' }).check();
    await expect(it.locator('.stories a')).toHaveText(['A galaxy far away']);
    await it.getByRole('radio', { name: 'SpaceX' }).check();
    await expect(it.locator('.stories a')).toHaveText(['Another ship on the tower']);
  });

  test('says so when there is none', async ({ visit }) => {
    const page = await visit('planetarium/news/', { at: NIGHT, answers: silent('api.spaceflightnewsapi.net'), fine: SILENCE });
    await expect(sheet(page, 'news').getByText('There is no paper today')).toBeVisible();
  });
});

test.describe('the missions', () => {
  const missions = (page: Page) => sheet(page, 'missions');

  test('are all on one table, and each of them has a page', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('planetarium/missions/', there);
    const it = missions(page);
    await expect(it.locator('.date')).toHaveText('24 December 2026today');
    await expect(it.getByRole('heading', { name: 'What comes next' })).toBeVisible();
    await it.getByRole('button', { name: /^Voyager 1/ }).click();
    expect(address(page)).toBe('/planetarium/missions/#voyager-1');
    await expect(it.locator('.one h3')).toHaveText('Voyager 1');
    await expect(it.locator('.one .state')).toHaveText('Between the stars');
    await expect(it.locator('.figures')).toContainText('26 billion km');
    await expect(it.locator('.figures')).toContainText('24 h 3 min');
    // Back to when it was at Saturn, and then to now.
    await it.locator('.stops button', { hasText: 'Past Saturn' }).click();
    await expect(it.locator('.date')).toHaveText('12 November 1980');
    await it.getByRole('button', { name: 'Today' }).click();
    await expect(it.locator('.date')).toHaveText('24 December 2026today');
    await it.getByRole('button', { name: '← All of them' }).click();
    expect(address(page)).toBe('/planetarium/missions/');
    await expect(it.locator('.one')).toBeHidden();
  });

  test('can be played, or pulled along by hand', async ({ visit }) => {
    const page = await visit('planetarium/missions/', { ...there, hash: 'cassini' });
    const it = missions(page);
    // What is over begins with its best day.
    await expect(it.locator('.one h3')).toHaveText('Cassini');
    await expect(it.locator('.date')).toHaveText('28 June 2004');
    const time = it.getByLabel('Time', { exact: true });
    await time.focus();
    await page.keyboard.press('Home');
    await expect(it.locator('.date')).toHaveText('15 October 1997');
    await expect(time).toHaveAttribute('aria-valuetext', '15 October 1997');
    await it.getByRole('button', { name: 'Play' }).click();
    await expect(it.locator('.date')).not.toHaveText('15 October 1997');
    await it.getByRole('button', { name: 'Stop' }).click();
    const stopped = await it.locator('.date').innerText();
    await page.waitForTimeout(400);
    await expect(it.locator('.date')).toHaveText(stopped);
    await page.keyboard.press('Escape');
    await land(page, 'planetarium');
  });

  test('open when somebody touches them on the table', async ({ visit }) => {
    const page = await visit('planetarium/missions/', there);
    const name = missions(page).locator('.names > *', { hasText: 'Juno' });
    await expect(name).toBeVisible();
    const { x, y } = await settled(name);
    await page.mouse.click(x, y);
    await expect(missions(page).locator('.one h3')).toHaveText('Juno');
    await page.evaluate(() => (location.hash = '#psyche'));
    await expect(missions(page).locator('.one h3')).toHaveText('Psyche');
  });
});

test.describe('the sky', () => {
  const sky = (page: Page) => sheet(page, 'sky');

  test('finds everything that has a name', async ({ visit }) => {
    const page = await visit('planetarium/sky/', there);
    const it = sky(page);
    const field = it.getByRole('combobox', { name: 'Find something' });
    await field.fill('satur');
    await expect(it.getByRole('option').first()).toContainText('Saturn');
    await expect(it.locator('.finder').getByRole('status')).toHaveText(/ Enter shows Saturn\.$/);
    await field.press('Enter');
    await expect(it.locator('.one h3')).toHaveText('Saturn');
    expect(address(page)).toBe('/planetarium/sky/#saturn');
    await expect(it.locator('.one figcaption')).toContainText('Through a telescope.');
    await field.fill('betelgeuse');
    await field.press('Enter');
    await expect(it.locator('.one h3')).toHaveText('Betelgeuse');
    await it.locator('.one dl').getByRole('button', { name: 'Orion' }).click();
    await expect(it.locator('.one h3')).toHaveText('Orion');
    await field.fill('xyzzy');
    await expect(it.getByText('Nothing up there is called that.')).toBeVisible();
    await field.press('Escape');
    await it.getByRole('button', { name: '← The whole sky' }).click();
    await expect(it.locator('.one')).toBeHidden();
    expect(address(page)).toBe('/planetarium/sky/');
  });

  test('has the right things in it, by the almanac', { tag: '@core' }, async ({ visit }) => {
    const page = await visit('planetarium/sky/', there);
    const it = sky(page);
    await expect(it.locator('.date')).toHaveText('01:00Thursday, 24 December 2026, now');
    // The Naval Observatory says so, too.
    await expect(it.getByText('It is really dark from')).toBeVisible();
    const next = it.locator('.stack', { has: page.getByRole('heading', { name: 'What comes next' }) }).last();
    await expect(next).toContainText('24 DecemberFull moonAt 01:28.');
    await expect(next).toContainText('Quadrantids');
    await expect(next).toContainText('2 August 2027The moon covers 93 % of the sun');
    await next.getByRole('button', { name: /The moon covers/ }).click();
    await expect(it.locator('.one h3')).toHaveText('The sun');
    await expect(it.locator('.date')).toContainText('2 August 2027');
    await it.getByRole('button', { name: 'Now', exact: true }).click();
    await expect(it.locator('.date')).toContainText('24 December 2026, now');
  });

  test('goes to another night, and lets it pass', async ({ visit }) => {
    const page = await visit('planetarium/sky/', there);
    const it = sky(page);
    await it.getByLabel('Which night').fill('1987-05-14');
    await expect(it.locator('.date')).toContainText('14 May 1987');
    await it.getByRole('button', { name: 'Play the night' }).click();
    const first = await it.locator('.date').innerText();
    await expect(it.locator('.date')).not.toHaveText(first);
    await it.getByRole('button', { name: 'Stop' }).click();
    await it.getByRole('button', { name: 'Play a year' }).click();
    await expect(it.locator('.date')).toContainText('always at');
    await it.getByRole('button', { name: 'Stop' }).click();
    // Somewhere else, there are other stars and other clocks.
    await it.getByRole('button', { name: 'Now', exact: true }).click();
    await it.getByLabel('From where').selectOption('Sydney');
    await expect(it.locator('.date')).toHaveText('12:00Thursday, 24 December 2026, now');
    await expect(it.getByText('The sun is up.')).toBeVisible();
  });

  test('turns with a finger, and opens what somebody touches', async ({ visit }) => {
    const page = await visit('planetarium/sky/', { ...there, hash: 'orion' });
    const it = sky(page);
    await expect(it.locator('.one h3')).toHaveText('Orion');
    const name = it.locator('.names > *', { hasText: 'Rigel' });
    await expect(name).toBeVisible({ timeout: 10_000 * PATIENT });
    const at = await settled(name);
    await drag(page, { x: 300, y: 500 }, { x: 380, y: 470 });
    const now = await settled(name);
    expect(now.x - at.x).toBeGreaterThan(40);
    await page.mouse.click(now.x, now.y);
    await expect(it.locator('.one h3')).toHaveText('Rigel');
  });
});

test.describe('the sky behind a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const sky = (page: Page) => sheet(page, 'sky');
  /** No browser on a computer has anything to say about how it is held. So this one gets the words for it, and a voice. */
  const phone = (page: Page, kind: 'android' | 'iphone' | 'dumb', may = 'granted') => page.addInitScript(([kind, may]) => {
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
    class Held extends Event {}
    if (kind === 'iphone') Object.assign(Held, { requestPermission: async () => may });
    Object.assign(window, {
      DeviceOrientationEvent: Held,
      /** Held that way until somebody holds it another way. Real ones never stop talking either. */
      holds: null,
      /** How many have asked for the screen to stay on, and have not let go of it. */
      awake: 0,
    });
    const count = (by: number) => ((window as unknown as { awake: number }).awake += by);
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => (count(1), { released: false, async release() { this.released = true; count(-1); } }) } });
    const type = kind === 'android' ? 'deviceorientationabsolute' : 'deviceorientation';
    setInterval(() => {
      const how = (window as unknown as { holds: object | null }).holds;
      if (how) dispatchEvent(Object.assign(new Held(type), { absolute: kind === 'android' }, how));
    }, 30);
  }, [kind, may] as const);
  const hold = (page: Page, how: object) => page.evaluate((how) => void Object.assign(window, { holds: how }), how);
  const awake = (page: Page) => page.evaluate(() => (window as unknown as { awake: number }).awake);
  const name = (page: Page, text: string) => sky(page).locator('.names > .on', { hasText: new RegExp(`^${text}$`) });
  /** How far something is from the middle of the window, in pixels. */
  const off = async (page: Page, text: string) => {
    const { x, y } = await settled(name(page, text));
    const { width, height } = page.viewportSize()!;
    return { x: Math.round(x - width / 2), y: Math.round(y - height / 2) };
  };
  const begin = (page: Page) => sky(page).getByRole('button', { name: 'Hold the phone up to the sky' }).click();

  for (const kind of ['android', 'iphone'] as const) {
    test(`shows what is behind it, on an ${kind}`, { tag: kind === 'iphone' ? '@core' : [] }, async ({ page, visit }) => {
      await phone(page, kind);
      await visit('planetarium/sky/', there);
      const it = sky(page);
      // An iPhone counts from wherever it was, and says next to that where its top points. Here that is off by 50 degrees.
      const from = kind === 'iphone' ? 50 : 0;
      const way = (az: number, up: number, roll = 0) => ({ alpha: (360 - az + from) % 360, beta: 90 + up, gamma: roll, ...(kind === 'iphone' && { webkitCompassHeading: 180, webkitCompassAccuracy: 10 }) });
      // Flat in the hand, with its top to the south. An iPhone only trusts its compass like that.
      await hold(page, { ...way(180, 0), beta: 30 });
      await begin(page);
      await expect(it.locator('.strip-held')).toContainText('The sky over Lisbon, where the phone points.');
      await expect(it.locator('.date')).toBeHidden();
      await hold(page, way(180, 8));
      const south = await off(page, 'South');
      expect(Math.abs(south.x), 'South is straight ahead').toBeLessThan(40);
      expect(south.y, 'and below the middle').toBeGreaterThan(30);
      // Turned by a quarter, there is Saturn, going down right in the west.
      await hold(page, way(270, 8));
      expect(Math.abs((await off(page, 'Saturn')).x)).toBeLessThan(40);
      await expect(name(page, 'South')).toHaveCount(0);

      // The compass is off, and somebody pushes the sky into place.
      const was = await off(page, 'Saturn');
      await drag(page, { x: 200, y: 300 }, { x: 260, y: 300 });
      expect((await off(page, 'Saturn')).x - was.x).toBeGreaterThan(40);

      await it.getByRole('button', { name: 'Put it down' }).click();
      await expect(it.locator('.date')).toBeVisible();
      await expect(it.getByRole('button', { name: 'Hold the phone up to the sky' })).toBeFocused();
      // Now it can be held any way, and nothing moves.
      const rest = await settled(name(page, 'Saturn'));
      await hold(page, way(20, 50));
      await page.waitForTimeout(400);
      expect(await settled(name(page, 'Saturn'))).toEqual(rest);
    });
  }

  test('says what somebody touches, and lets them read about it', async ({ page, visit }) => {
    await phone(page, 'android');
    await visit('planetarium/sky/', there);
    const it = sky(page);
    // Orion is high up in the south at one in the morning.
    await hold(page, { alpha: 160, beta: 130, gamma: 0 });
    await begin(page);
    const at = await settled(name(page, 'Rigel'));
    // Nobody touches the screen for a while, and it stays on.
    expect(await awake(page)).toBe(1);
    await page.mouse.click(at.x, at.y);
    await expect(it.locator('.strip-held b')).toHaveText('Rigel');
    await it.getByRole('button', { name: 'Read about it' }).click();
    await expect(it.locator('.one h3')).toHaveText('Rigel');
    await expect(it.locator('.strip-held')).toBeHidden();
    expect(await awake(page)).toBe(0);
  });

  test('says so if it may not know', async ({ page, visit }) => {
    await phone(page, 'iphone', 'denied');
    await visit('planetarium/sky/', there);
    await begin(page);
    await expect(sky(page).getByText('Your browser does not let this page know how the phone is held.')).toBeVisible();
    await expect(sky(page).locator('.date')).toBeVisible();
  });

  test('says so if there is nothing to know', async ({ page, visit }) => {
    await phone(page, 'dumb');
    await visit('planetarium/sky/', there);
    await begin(page);
    await expect(sky(page).getByText('This device does not say how it is held.')).toBeVisible();
    await expect(sky(page).locator('.date')).toBeVisible();
  });

  test('is not offered where nobody can hold it up', async ({ page, visit }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 0 }));
    await visit('planetarium/sky/', there);
    await expect(sky(page).getByRole('button', { name: 'Play the night' })).toBeVisible();
    await expect(sky(page).getByRole('button', { name: 'Hold the phone up to the sky' })).toBeHidden();
  });
});
