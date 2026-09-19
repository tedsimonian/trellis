import { useSyncExternalStore } from 'react';

import { createBroadcast } from '../signals';

let refused = false;

const followers = createBroadcast(
  () => undefined,
  () => undefined,
);

export function sayEditRefused(next: boolean): void {
  if (next === refused) return;
  refused = next;
  followers.tell();
}

export function useEditRefused(): boolean {
  return useSyncExternalStore(followers.subscribe, () => refused);
}
