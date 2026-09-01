import { createElement, type ComponentType } from 'react';

import { buildOrNothing } from './crash/build';
import { crashFrom, logCrash } from './crash/crash';
import { CrashScreen } from './crash/crash-screen';

/**
 * The first layer: what gets registered as the root, given work that may throw.
 *
 * The rule, with no `require` in it, so it can be driven by a test that hands it
 * a load which throws. `index.ts` is the caller and holds the deferral itself,
 * along with the measurement that says why the deferral is necessary rather
 * than tidy.
 *
 * **A load that fails registers a root all the same**, which is the whole of the
 * decision here. Letting the throw escape leaves `registerRootComponent`
 * uncalled, so the phone shows the splash and then nothing, which is exactly
 * what the captain's handset did for a week.
 */

/** Whatever the entry has to do before there is an app to draw. */
export type LoadApp = () => ComponentType;

/**
 * The app, or the screen that says why there is none.
 *
 * @param load - The entry's own work: loading the app and configuring what it
 *               needs before the first frame.
 * @returns A component `registerRootComponent` can be given, whichever happened.
 */
export function rootComponent(load: LoadApp): ComponentType {
  try {
    return load();
  } catch (thrown) {
    const crash = crashFrom(thrown);
    logCrash(crash);
    const build = buildOrNothing();
    return function CouldNotStart(): React.JSX.Element {
      return createElement(CrashScreen, { build, crash });
    };
  }
}
