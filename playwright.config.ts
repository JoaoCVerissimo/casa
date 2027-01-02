import { defineConfig } from '@playwright/test';
import { LOCK } from './test/lock.ts';

/**
 * The tests that need a browser. They look at the finished site, so it has to be built first; `pnpm test:site` does both.
 * They use the Chrome that is installed on the computer, and they never ask anybody on the internet anything, apart from
 * those in `test/live`. With `SITE=https://…` they go to that address instead, and try what is really there.
 */
const site = process.env.SITE?.replace(/\/+$/, '') || undefined;
const mac = process.platform === 'darwin';
/** Two copies of the house on one computer need one each, or the second one looks at the first one's site without a word. */
const port = process.env.PORT ?? '4400';
/** Without a graphics card everything still works, only slower. That is how it runs on GitHub. */
const slow = !!process.env.CI;
/** Without one, Chrome does the graphics by calculation, and that takes half a minute for a paper with a lot of fine lines on it. So it had better draw those the old way. */
const BY_HAND = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas', '--disable-gpu-rasterization'];
const alone = { fullyParallel: false, workers: 1 };
/** Firefox hardly sends any pictures from a window that is covered by another one. So on GitHub, everybody who works there has a screen of their own. The first one has this number. */
const { SCREENS, TEST_PARALLEL_INDEX = '0' } = process.env;
const own = SCREENS && { env: { ...process.env, DISPLAY: `:${Number(SCREENS) + Number(TEST_PARALLEL_INDEX)}` } as Record<string, string> };
/** Speed needs a computer that has nothing else to do, and the finished files are only here. */
const rest = { testIgnore: site ? /speed|finished|pocket/ : /speed/, grepInvert: /@heard/ };
const chrome = {
  channel: 'chrome',
  // Two devices that look for each other are both this one here. Chrome would only tell them that under a made-up name, and not every computer knows how to look that up.
  launchOptions: { args: ['--hide-scrollbars', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns', ...(mac && !process.env.BY_HAND ? ['--use-angle=metal', '--enable-gpu'] : BY_HAND)] },
};

export default defineConfig({
  testDir: 'test/site',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: slow ? 2 : 3,
  timeout: slow ? 180_000 : 45_000,
  expect: { timeout: slow ? 45_000 : 9_000 },
  forbidOnly: slow,
  retries: slow ? 1 : 0,
  reporter: slow ? [['github'], ['list']] : 'list',
  use: {
    baseURL: site ?? `http://127.0.0.1:${port}`,
    viewport: { width: 1280, height: 800 },
    acceptDownloads: true,
    actionTimeout: slow ? 45_000 : 9_000,
    // Whoever runs them in New York should see the same as everybody else.
    locale: 'en-GB',
    timezoneId: 'Europe/Lisbon',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Every one of these three waits for the one before. `--no-deps` runs one of them by itself.
    { name: 'works', ...rest, use: chrome },
    // Whatever somebody has to listen to. A computer that is busy leaves out pieces of the sound, so these run one after the other, and get a second chance.
    { name: 'heard', testIgnore: /speed/, grep: /@heard/, dependencies: ['works'], ...alone, retries: 1, use: chrome },
    // Two at a time would slow each other down.
    { name: 'speed', testMatch: /speed/, dependencies: ['heard'], ...alone, use: chrome },

    // The same as the first one, in the other two kinds of browsers. `pnpm exec playwright install webkit firefox` gets them.
    // How much a room weighs, and how often it gets drawn, is the same everywhere, and only Chrome lets anybody count it.
    { name: 'safari', ...rest, testIgnore: /speed|thrift/, use: { browserName: 'webkit' } },
    // Firefox has nothing to draw a room with when it runs on Linux without a window. So it needs a screen there, and be it one that nobody sees.
    // And some pictures it has just saved it opens in a tab of their own. That is its own idea, and a test would wait for the file forever.
    { name: 'firefox', ...rest, testIgnore: /speed|thrift/, use: { browserName: 'firefox', headless: process.platform !== 'linux', launchOptions: { ...own, firefoxUserPrefs: { 'browser.download.viewableInternally.enabledTypes': '' } } } },

    // Every page, and of everything else the most important thing. Every change has to get through these.
    { name: 'core', ...rest, grep: /@core/, use: chrome },
    // What nobody can try at the real house, because it takes the finished files or the password. When everybody else goes there, somebody does these at home.
    { name: 'home', testMatch: /\/(pocket|post|trunk|finished|best)\.spec\.ts$/, grepInvert: /@heard/, use: chrome },
    // All pages with the real neighbours, one after the other, because some of them only answer so often.
    { name: 'live', testDir: 'test/live', ...alone, use: chrome },
  ],
  ...(!site && { webServer: { command: `node scripts/serve.ts ${port}`, url: `http://127.0.0.1:${port}`, reuseExistingServer: true, stdout: 'ignore', env: { HOUSE_LOCK: LOCK } } }),
});
