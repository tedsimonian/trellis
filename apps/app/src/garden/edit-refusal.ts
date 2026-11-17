import { useSyncExternalStore } from 'react';

import { createBroadcast } from '../device/signals';

let refused: ReadonlySet<string> = new Set();

let lastKey = '';

const followers = createBroadcast(
  () => undefined,
  () => undefined,
);

function keyOf(ids: readonly string[]): string {
  return [...ids].sort().join('\n');
}

export function sayEditRefused(ids: readonly string[]): void {
  const next = keyOf(ids);
  if (next === lastKey) return;
  lastKey = next;
  refused = new Set(ids);
  followers.tell();
}

export function useEditRefused(): ReadonlySet<string> {
  return useSyncExternalStore(followers.subscribe, () => refused);
}
