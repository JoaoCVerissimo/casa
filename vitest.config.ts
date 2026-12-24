import { defineConfig } from 'vitest/config';

/** The tests that need no browser. The others are in `test/site`, and Playwright runs them. */
export default defineConfig({
  test: {
    include: ['{src,test,scripts}/**/*.test.ts'],
    // Some of them work out a whole piano, and the computer may be busy with something else.
    testTimeout: 30_000,
  },
});
