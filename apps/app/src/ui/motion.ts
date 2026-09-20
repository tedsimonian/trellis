import { tokens } from '@trellis/design-tokens';
import { Easing, type EasingFunction } from 'react-native';

export const ARRIVING: EasingFunction = Easing.bezier(...tokens.motion.easing.standard);

export const LEAVING: EasingFunction = Easing.bezier(...tokens.motion.easing.exit);

export function motionDuration(ms: number, reduced: boolean): number {
  return reduced ? tokens.motion.reducedDuration : ms;
}
