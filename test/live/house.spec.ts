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
    const script = /\/_astro\/[^"]+\.js/.exec(await page.text())![0];
    const { 'content-encoding': packed, 'cache-control': kept } = (await request.get(script)).headers();
    expect(packed, 'scripts should be packed').toMatch(/br|gzip|zstd/);
    expect(kept, 'what never changes should only be sent once').toContain('immutable');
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
