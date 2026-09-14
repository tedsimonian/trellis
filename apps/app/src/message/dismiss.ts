import { tokens } from '@trellis/design-tokens';

const READING_CHARS_PER_SECOND = 20;

const MILLISECONDS_PER_SECOND = 1000;

const LINGER_FLOOR_MS = 4000;

const LINGER_CEILING_MS = 10000;

const SWIPE_TRAVEL_MIN = tokens.touch.min;

// Android's own touch slop, which is the distance the platform uses to tell a tap that wobbled from
// a drag that started.
const SWIPE_SLOP = 8;

export function lingerFor(...words: readonly string[]): number {
  const characters = words.reduce((total, word) => total + word.length, 0);
  const read = (characters / READING_CHARS_PER_SECOND) * MILLISECONDS_PER_SECOND;
  return Math.min(LINGER_CEILING_MS, Math.max(LINGER_FLOOR_MS, Math.round(read)));
}

export function swipeHasBegun(across: number, along: number): boolean {
  return Math.abs(across) > SWIPE_SLOP && Math.abs(across) > Math.abs(along);
}

export function takenBySwipe(travel: number): boolean {
  return Math.abs(travel) >= SWIPE_TRAVEL_MIN;
}

export function leavesOnItsOwn(carriesAnAction: boolean): boolean {
  return !carriesAnAction;
}
