import { pages } from '../site/addresses';
import { expect, test } from './kit';

test.describe('The house', () => {
  for (const path of pages)
    test(`${path ? `/${path}/` : 'The library'} opens`, async ({ open }) => {
      const page = await open(path && `${path}/`);
      await expect(page.locator('.casa')).toHaveAttribute('data-here', path);
      await expect(page).toHaveTitle(/\S/);
    });

  test('A wrong address leads to the page that says so', async ({ request }) => {
    const answer = await request.get('/there-is-no-such-room/');
    expect(answer.status()).toBe(404);
    expect(await answer.text()).toContain('There is no such room');
  });
});

test.describe('The server', () => {
  test('Files come quickly: they are packed, and kept by the browser', async ({ request }) => {
    const page = await request.get('/');
    expect(page.headers()['content-encoding'], 'pages should be packed').toMatch(/br|gzip|zstd/);
    const scripts = new Set([...(await page.text()).matchAll(/\/_astro\/[^"]+\.js/g)].map(([it]) => it));
    const answers = await Promise.all([...scripts].map((it) => request.get(it)));
    for (const it of answers) expect(it.headers()['cache-control'], 'what never changes should only be sent once').toContain('immutable');
    // Chrome looks at the picture in the tab every time the address changes, and that is at every step.
    for (const it of await Promise.all(['/favicon.svg', '/favicon.ico'].map((it) => request.get(it)))) {
      expect(it.ok(), `${it.url()} should be there`).toBe(true);
      expect(it.headers()['cache-control'], `nobody should have to ask for ${it.url()} again and again`).toContain('max-age=86400');
    }
    // Nobody packs a tiny one. That would only make it larger.
    const large = (await Promise.all(answers.map(async (it) => ((await it.body()).length > 4096 ? [it] : [])))).flat();
    expect(large.length, 'there should be scripts that are worth it').toBeGreaterThan(0);
    for (const it of large) expect(it.headers()['content-encoding'], `${new URL(it.url()).pathname} should be packed`).toMatch(/br|gzip|zstd/);
  });

  test('Music can begin anywhere in a piece', async ({ request }) => {
    const [piece] = /\/_astro\/[^"]+\.mp3/.exec(await (await request.get('/music/records/')).text())!;
    const answer = await request.get(piece, { headers: { range: 'bytes=1000-1999' } });
    expect(answer.status(), 'the server should send just a part of a file').toBe(206);
    expect((await answer.body()).length).toBe(1000);
    expect(answer.headers()['content-type']).toBe('audio/mpeg');
  });

  test('Browsers are told to let nobody in who is not on the list of neighbours', async ({ request }) => {
    const answer = await request.get('/');
    expect(await answer.text()).toMatch(/<meta http-equiv="Content-Security-Policy" content="default-src 'none';/);
    expect(answer.headers()).toMatchObject({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN' });
  });

  test('A link to the house brings its picture along', async ({ request }) => {
    for (const path of ['', 'music/']) {
      const picture = /property="og:image" content="([^"]+)"/.exec(await (await request.get(`/${path}`)).text())?.[1];
      // Only the real address knows where its pictures are.
      test.skip(!picture, 'This copy of the house does not know where it lives');
      const answer = await request.get(picture!);
      expect(answer.status(), picture).toBe(200);
      expect(answer.headers()['content-type']).toBe('image/jpeg');
    }
  });
});
