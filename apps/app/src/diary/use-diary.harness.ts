import type { UnitPreferences } from '@trellis/domain';

import { useDiary as useRealDiary, type DiaryHandle } from './use-diary.ts';

/**
 * The diary, held in the one state it draws that a run cannot otherwise reach.
 *
 * `metro.config.js` resolves this file in place of `use-diary.ts` when the
 * visual harness asks it to, and never otherwise. Without it the lane's
 * skeleton has no picture at all: the book is null for exactly one frame while
 * device storage is read, and no shutter is that fast. The design system draws
 * that state on `component-states.html`, and a state the cards draw and the
 * harness cannot reach is a state nobody has ever compared.
 *
 * **It delegates unless it is asked not to.** Off the flag this is the real
 * hook, so a build without this file draws exactly what a harness run does.
 *
 * What it stands in for is the read and nothing else. The chrome, the strip and
 * the standing-in rows in the picture are the real ones; only the answer log
 * stays unread.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/** Where the harness names the state it wants. Device storage, as the others are. */
export const HARNESS_DIARY_KEY = 'trellis.harness.diary.v1';

/** The one state this stands in for: the lane before device storage has answered. */
const LOADING = 'loading';

/**
 * Whether the harness asked for the lane's loading state.
 *
 * `localStorage` and not `AsyncStorage`, for the reason every other stand-in
 * reads it that way: an asynchronous read would draw the other state first.
 *
 * @returns True where the flag is set.
 */
function loadingAsked(): boolean {
  try {
    return globalThis.localStorage.getItem(HARNESS_DIARY_KEY) === LOADING;
  } catch {
    return false;
  }
}

/**
 * Follows the book, or holds it unread.
 *
 * The real hook is called either way, so no rule about hooks is bent here: what
 * the flag changes is the answer and never the call.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The book, with its rows withheld under the flag.
 */
export function useDiary(units: UnitPreferences): DiaryHandle {
  const real = useRealDiary(units);
  if (!loadingAsked()) return real;
  // The notice goes with the rows. It is a strip above the lane saying what the
  // app could not check, and a picture of the loading state with one on it
  // would be a picture of two states.
  return { ...real, rows: null, notice: null };
}
