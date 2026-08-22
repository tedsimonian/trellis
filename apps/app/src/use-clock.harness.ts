import { useSyncExternalStore } from 'react';

import { createClock, type Clock, type ClockSource } from './clock';
import { schedule, watchForeground } from './device-signals';
import { harnessGardenAsked } from './garden/harness-garden-asked';
import { HARNESS_CLOCK, SEEDED_CLOCK } from './garden/harness-garden';

/**
 * The instant every screen works from, made to agree with the garden the
 * harness is drawing.
 *
 * `metro.config.js` resolves this file in place of `use-clock.ts` when the
 * visual harness asks it to, and never otherwise.
 *
 * **A fixture garden and the wall clock are eight months apart.** Every fixture
 * pins its season to `HARNESS_TODAY`, which is 15 April 2027, so that two runs
 * photograph the same garden. The app then read the real clock for what today
 * is, compared a forecast eight months ahead of it against today, and correctly
 * headed the screen with "I have not been able to check your weather since
 * Thursday. This is what I knew then." The app was right and the picture was
 * wrong, which is the same fault the offline band was and in the same strip; see
 * `docs/visual-comparison-offline-band-2026-08-22.md`, which named this as the
 * one thing it did not fix.
 *
 * **So the stand-in answers a fixed instant on every surface, and never the wall
 * clock.** A surface that names a fixture garden gets `HARNESS_CLOCK`, which is
 * the instant that garden is already drawn at, so the day, the diary and the
 * Garden tab are all reading one clock rather than two. A surface that names no
 * fixture stands on the seeded season and gets `SEEDED_CLOCK`, which is a day
 * inside that season's own forecast.
 *
 * **Reading the wall clock on the seeded surfaces is what a baseline cannot
 * carry.** `pnpm shots compare` now judges the app against a frozen picture of
 * itself rather than against the prototype, so a picture that moves with the
 * calendar is a red run every morning: the date at the head of the day, the
 * jobs the season released, the weeks the diary counts and the month the
 * shortlist names all move, and after the last day the forecast covers the
 * quiet strip states that the weather is out of date. None of that is the app
 * changing. So the seeded surfaces are pinned too, and the two freshness bands
 * are photographed the only way that stays true: `notice-offline` and
 * `notice-stale` ask for their band by name through `notice.harness.ts`, so
 * nothing here can take either of them off.
 *
 * Nothing else is stood in for. The watch, the day turn, the foreground signal
 * and every sentence the instant produces are the app's own, and the answer is
 * still reached through `createClock` rather than around it, so a screen that
 * subscribes here subscribes to exactly what it would on a phone.
 */

/**
 * The fixture's own instant, or the seeded season's.
 *
 * Asked on every read rather than resolved once, because that is what
 * `ClockSource` is: the clock re-reads on the foreground and on the day turn,
 * and a source that had decided in advance would be a different kind of thing
 * from the one the app hands `createClock` on a phone. The flag itself is
 * written before the bundle loads and nothing clears it while the app runs, so
 * the answer does not change; the read is one `localStorage` lookup on each of
 * the two events that can move the instant.
 *
 * @returns The instant the app is to work from.
 */
function readInstant(): Date {
  return harnessGardenAsked() === null ? SEEDED_CLOCK : HARNESS_CLOCK;
}

/**
 * The harness's clock, over the real foreground signal and the real timer.
 *
 * At module scope for the reason the real edge holds one there: one instant for
 * the whole app is the point, and two watches would let the Tasks tab and the
 * Garden tab disagree about what day it is.
 */
const harnessSource: ClockSource = { read: readInstant, watchForeground, schedule };

/** The one clock, built the way the phone's own is. */
const harnessClock: Clock = createClock(harnessSource);

/**
 * The instant every screen works from.
 *
 * @returns The current instant, stable until it genuinely changes.
 */
export function useClock(): Date {
  return useSyncExternalStore(harnessClock.subscribe, harnessClock.read);
}
