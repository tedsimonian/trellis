import { createValueStore, useStoreValue } from '../device/value-store';

const refusedIds = createValueStore<ReadonlySet<string>>(new Set());

let lastKey = '';

function keyOf(ids: readonly string[]): string {
  return [...ids].sort().join('\n');
}

export function sayEditRefused(ids: readonly string[]): void {
  const next = keyOf(ids);
  if (next === lastKey) return;
  lastKey = next;
  refusedIds.set(new Set(ids));
}

export function useEditRefused(): ReadonlySet<string> {
  return useStoreValue(refusedIds);
}
