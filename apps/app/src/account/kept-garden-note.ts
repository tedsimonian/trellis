import { createValueStore, useStoreValue } from '../device/value-store';

const keptGardenNoteShown = createValueStore(false);

export function showKeptGardenNote(): void {
  keptGardenNoteShown.set(true);
}

export function closeKeptGardenNote(): void {
  keptGardenNoteShown.set(false);
}

export function useKeptGardenNote(): boolean {
  return useStoreValue(keptGardenNoteShown);
}
