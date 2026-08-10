import { act } from '@testing-library/react-native';
import { tokens } from '@trellis/design-tokens';
import { Animated, Easing, type EasingFunction } from 'react-native';
import { vi } from 'vitest';

/**
 * How a drawn test reads what an animation was actually given, and decides when
 * it ends.
 *
 * Two things make this necessary. An easing curve is a function, so it cannot be
 * compared by value and does not survive being serialised; what a test can do is
 * run it, and two curves that agree at every sample are the same curve. And
 * under this runner `Animated` is a mock whose animations finish the instant they
 * are started, so waiting proves nothing about a duration and a looping animation
 * would recurse until the stack gave out. Holding every animation solves both:
 * nothing runs away, and each one can be read and then released a step at a time.
 */

/**
 * Where along a curve it is read.
 *
 * Both ends and three points between them. Any two cubic beziers that agree at
 * all five are the same curve for a purpose like this one; a curve typed out by
 * hand instead of read from the token is not.
 */
const SAMPLES: readonly number[] = [0, 0.25, 0.5, 0.75, 1];

/**
 * One easing curve, as a row of numbers that can be compared.
 *
 * @param easing - The curve an animation was configured with.
 * @returns Its value at each sample point.
 * @throws {Error} When the animation carried no curve at all, which is a drop
 *   rather than a mismatch and deserves to say so.
 */
export function curveOf(easing: EasingFunction | undefined): readonly number[] {
  if (easing === undefined) {
    throw new Error('The animation was given no easing at all.');
  }
  return SAMPLES.map((at) => easing(at));
}

/** The curve `motion.easing.standard` describes, built from the token itself. */
export const ARRIVING_CURVE: readonly number[] = curveOf(
  Easing.bezier(...tokens.motion.easing.standard),
);

/** The curve `motion.easing.exit` describes, built from the token itself. */
export const LEAVING_CURVE: readonly number[] = curveOf(
  Easing.bezier(...tokens.motion.easing.exit),
);

/** One animation, held so a test can read it and decide when it ends. */
export interface HeldAnimation {
  /** What it was asked for, which is what the device would have been given. */
  readonly config: Animated.TimingAnimationConfig;
  /** Runs it to its end, the way the frame after its last one would. */
  readonly finish: () => void;
}

/**
 * Takes hold of every animation started from here on.
 *
 * The spy is undone by `vi.restoreAllMocks`, so a suite using this needs one in
 * `afterEach`.
 *
 * @returns The animations, in the order they were built, filling as they run.
 */
export function holdEveryAnimation(): readonly HeldAnimation[] {
  const held: HeldAnimation[] = [];
  vi.spyOn(Animated, 'timing').mockImplementation((_value, config) => {
    let ended: Animated.EndCallback | undefined;
    held.push({
      config,
      finish: () => {
        ended?.({ finished: true });
      },
    });
    return {
      start: (callback) => {
        ended = callback;
      },
      stop: () => {
        ended?.({ finished: false });
      },
      reset: () => undefined,
    };
  });
  return held;
}

/**
 * One held animation, named so that a missing one fails as itself.
 *
 * @param held - Every animation started so far.
 * @param index - Which one to read.
 * @returns That animation.
 * @throws {Error} When the app never started it.
 */
export function animationAt(held: readonly HeldAnimation[], index: number): HeldAnimation {
  const animation = held[index];
  if (animation === undefined) {
    throw new Error(`No animation at position ${index}; ${held.length} ran in all.`);
  }
  return animation;
}

/**
 * Lets one held animation reach its end, and the tree settle after it.
 *
 * @param held - Every animation started so far.
 * @param index - Which one to finish.
 */
export async function finishAnimation(
  held: readonly HeldAnimation[],
  index: number,
): Promise<void> {
  const animation = animationAt(held, index);
  await act(async () => {
    animation.finish();
    await Promise.resolve();
  });
}
