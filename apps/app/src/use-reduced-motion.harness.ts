import { Platform, type PlatformOSType } from 'react-native';

import { useReducedMotion as realUseReducedMotion } from './use-reduced-motion.ts';

/**
 * Whether the phone is asking for less movement, answered for a browser that is
 * about to be photographed.
 *
 * `metro.config.js` resolves this file in place of `use-reduced-motion.ts` when
 * the visual harness asks it to, and never otherwise.
 *
 * **A picture is a still frame, so the browser route asks for no movement at
 * all.** Every animation in this app collapses to the same end state under
 * reduced motion rather than taking a different path, which is the whole of what
 * `motionDuration` is for, so nothing a picture draws moves because of this. The
 * theme cross fade ends at `opacity: 0` either way and the season sheet ends at
 * rest either way; what changes is only how long each takes to get there, and
 * the shutter already waits for a page that has stopped.
 *
 * **One surface has no end state to wait for, and it is why this file exists.**
 * `DiarySkeleton` pulses its opacity between two values for as long as it is on
 * screen, driven by a React Native `Animated.Value` that
 * `document.getAnimations()` cannot see and nothing can pause. So `diary-loading`
 * was photographed at whatever point of the pulse the shutter happened to open
 * on: three captures at one commit gave six distinct files, differing by up to
 * 27 756 pixels of 334 544 inside the skeleton block. The skeleton already draws
 * a still state under reduced motion, at `PULSE_TO`, so asking for it is what
 * pins the picture rather than anything the harness does to the page.
 *
 * **On a phone it delegates.** Reduced motion is a real accessibility answer a
 * handset gives truthfully, and a stand-in that overwrites a true answer makes a
 * device picture less true rather than more; `read-build-identity.harness.ts`
 * and `notify/use-permission.harness.ts` both keep that rule and say why. The
 * one surface this pins is refused on the device route anyway, because
 * `use-diary.harness.ts` holds the book unread off a mark only the app itself
 * can write on a phone.
 *
 * Nothing about any drawing is stood in for. Every surface, every control and
 * every sentence in the picture is the real one, at the end state its own
 * animation was going to reach.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against the
 * request rather than against the file that wrote it.
 */

/** What a browser answers: no movement, because a picture is a still frame. */
const BROWSER_ANSWER = true;

/**
 * Whether movement is wanted, given the platform.
 *
 * @param os - The platform the app is running on.
 * @param real - What the platform itself says about reduced motion.
 * @returns The answer to draw with.
 */
export function reducedMotionOn(os: PlatformOSType, real: boolean): boolean {
  return os === 'web' ? BROWSER_ANSWER : real;
}

/**
 * Whether the phone is asking for less movement.
 *
 * The real watch is subscribed to either way, so no rule about hooks is bent
 * here: what the flag changes is the answer and never the call.
 *
 * @returns True while movement is to be left out.
 */
export function useReducedMotion(): boolean {
  return reducedMotionOn(Platform.OS, realUseReducedMotion());
}
