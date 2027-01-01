import { defineConfig } from 'vitest/config';

/** The tests that need no browser. The others are in `test/site`, and Playwright runs them. */
export default defineConfig({
  test: {
    include: ['{src,test,scripts}/**/*.test.ts'],
    // Some of them work out a whole piano, and the computer may be busy with something else.
    testTimeout: 30_000,
    // Node has begun to keep things the way a browser does, but only if somebody gives it a file for that. Here it should have nothing.
    execArgv: ['--no-experimental-webstorage'],
  },
});
