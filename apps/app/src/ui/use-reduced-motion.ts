import { AccessibilityInfo } from 'react-native';

import { useAccessibilitySetting } from './use-accessibility-setting';

function readReducedMotion(): Promise<boolean> {
  return AccessibilityInfo.isReduceMotionEnabled();
}

/**
 * Says whether the phone asks for reduced motion. It answers false until the phone has replied, so
 * the first frame moves even on a phone that wants reduced motion.
 */
export function useReducedMotion(): boolean {
  return useAccessibilitySetting(readReducedMotion, 'reduceMotionChanged');
}
