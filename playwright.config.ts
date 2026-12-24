import { defineConfig } from '@playwright/test';

/**
 * The tests that need a browser. They look at the finished site, so it has to be built first; `pnpm test:site` does both.
 * They use the Chrome that is installed on the computer, and they never ask anybody on the internet anything.
 */
const mac = process.platform === 'darwin';
/** Without a graphics card everything still works, only much slower. That is how it runs on GitHub. */
const slow = !!process.env.CI;
const alone = { fullyParallel: false, workers: 1 };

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
    baseURL: 'http://127.0.0.1:4400',
    channel: 'chrome',
    viewport: { width: 1280, height: 800 },
    acceptDownloads: true,
    actionTimeout: slow ? 45_000 : 9_000,
    // Whoever runs them in New York should see the same as everybody else.
    locale: 'en-GB',
    timezoneId: 'Europe/Lisbon',
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--hide-scrollbars', '--ignore-gpu-blocklist', ...(mac ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] },
  },
  // Every one of these waits for the one before. `--no-deps` runs one of them by itself.
  projects: [
    { name: 'works', testIgnore: /speed/, grepInvert: /@heard/ },
    // Whatever somebody has to listen to. A computer that is busy leaves out pieces of the sound, so these run one after the other, and get a second chance.
    { name: 'heard', testIgnore: /speed/, grep: /@heard/, dependencies: ['works'], ...alone, retries: 1 },
    // Two at a time would slow each other down.
    { name: 'speed', testMatch: /speed/, dependencies: ['heard'], ...alone },
  ],
  webServer: { command: 'node --experimental-strip-types --no-warnings scripts/serve.ts 4400', url: 'http://127.0.0.1:4400', reuseExistingServer: true, stdout: 'ignore' },
});
