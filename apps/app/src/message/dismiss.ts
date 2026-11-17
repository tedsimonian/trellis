import { tokens } from '@trellis/design-tokens';

const SWIPE_TRAVEL_MIN = tokens.touch.min;

// Android's own touch slop, which is the distance the platform uses to tell a tap that wobbled from
// a drag that started.
const ANDROID_TOUCH_SLOP_DP = 8;

export function swipeHasBegun(across: number, along: number): boolean {
  return Math.abs(across) > ANDROID_TOUCH_SLOP_DP && Math.abs(across) > Math.abs(along);
}

export function takenBySwipe(travel: number): boolean {
  return Math.abs(travel) >= SWIPE_TRAVEL_MIN;
}
