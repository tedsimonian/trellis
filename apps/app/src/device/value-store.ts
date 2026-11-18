import { useSyncExternalStore } from 'react';

import { createBroadcast, type Unwatch } from './broadcast';

export interface ValueStore<T> {
  readonly read: () => T;
  readonly set: (next: T) => void;
  readonly subscribe: (onChange: () => void) => Unwatch;
}

function doNothing(): void {
  return undefined;
}

/**
 * Holds one value outside React that any component can follow through {@link useStoreValue}.
 * Setting the value it already holds tells nobody.
 */
export function createValueStore<T>(initial: T): ValueStore<T> {
  let value = initial;
  const followers = createBroadcast(doNothing, doNothing);
  return {
    read: () => value,
    set: (next) => {
      if (Object.is(value, next)) return;
      value = next;
      followers.tell();
    },
    subscribe: followers.subscribe,
  };
}

export function useStoreValue<T>(store: ValueStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.read);
}
