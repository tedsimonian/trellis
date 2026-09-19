import { useSyncExternalStore } from 'react';

import { createBroadcast } from '../signals';

let refused: string | null = null;

const followers = createBroadcast(
  () => undefined,
  () => undefined,
);

export function sayEditRefused(next: string | null): void {
  if (next === refused) return;
  refused = next;
  followers.tell();
}

export function useEditRefused(): string | null {
  return useSyncExternalStore(followers.subscribe, () => refused);
}
