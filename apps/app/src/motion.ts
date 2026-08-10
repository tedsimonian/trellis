import { tokens } from '@trellis/design-tokens';
import { Easing, type EasingFunction } from 'react-native';

/**
 * The two curves and the one duration rule every animation in this app reads.
 *
 * The design system states both curves outright: "Standard cubic-bezier(0.2, 0,
 * 0, 1) for anything arriving, cubic-bezier(0.4, 0, 1, 1) for anything leaving."
 * They are built once here rather than at each call site, because a curve typed
 * out again is a curve that can drift from the token it came from.
 *
 * Nothing in this product is only legible while it moves, so every animation is
 * allowed to be taken away. That is what `motionDuration` is for.
 */

/**
 * The curve anything arriving takes, from `motion.easing.standard`.
 *
 * Fast away from the start and a long settle, which is what makes a surface read
 * as having come to rest rather than having stopped.
 */
export const ARRIVING: EasingFunction = Easing.bezier(...tokens.motion.easing.standard);

/**
 * The curve anything leaving takes, from `motion.easing.exit`.
 *
 * The mirror of `ARRIVING`: slow away from the start and still accelerating when
 * it goes, so nothing appears to stop on its way out.
 */
export const LEAVING: EasingFunction = Easing.bezier(...tokens.motion.easing.exit);

/**
 * How long a motion may take, once the phone has had its say.
 *
 * The system's rule is absolute: "When the operating system asks for reduced
 * motion, every duration collapses to 1ms and travel becomes a cross fade." So
 * this takes the duration a surface wants and returns the one it gets.
 *
 * It collapses rather than cancels on purpose. A motion that is skipped entirely
 * has to state its end position twice, once for each path, and the two copies
 * drift; a motion that runs in a millisecond arrives at the same place by the
 * same code.
 *
 * @param ms - The duration the design system states for this motion.
 * @param reduced - Whether the phone is asking for less movement.
 * @returns The duration to hand the animation.
 */
export function motionDuration(ms: number, reduced: boolean): number {
  return reduced ? tokens.motion.reducedDuration : ms;
}
