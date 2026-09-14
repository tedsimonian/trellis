import { createElement, type ComponentType } from 'react';

import { buildOrNothing } from './crash/build';
import { crashFrom, logCrash } from './crash/crash';
import { CrashScreen } from './crash/crash-screen';

export type LoadApp = () => ComponentType;

// React Native draws nothing at all when no root component is registered, so a load that throws still has to register one: https://reactnative.dev/docs/appregistry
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
