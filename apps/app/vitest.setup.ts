import { afterEach } from 'vitest';

/**
 * What every drawn test needs before it runs: an empty screen.
 *
 * React Native Testing Library unmounts after each test on its own, but only
 * when `afterEach` is a global, which is how Jest publishes it. This repository
 * leaves Vitest's globals off, so nothing was calling it and every tree stayed
 * mounted for the whole file. That is not a slow test, it is a wrong one: the
 * app's clock is one module-scope object that stops listening when its last
 * screen goes, so a tree left mounted by the previous test keeps the clock alive
 * and the next test reads an instant it never set.
 *
 * Registering it here rather than in each file means a third drawn test cannot
 * forget it.
 *
 * The library is imported inside the hook rather than at the top of the file
 * because setup files run in the order Vite merged them, and this one can be
 * reached before `vitest-native` has made React Native's own source loadable.
 * By the time a test has finished, it certainly has.
 */
afterEach(async () => {
  const { cleanup } = await import('@testing-library/react-native');
  await cleanup();
});
