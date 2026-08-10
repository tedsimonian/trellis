import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Whether the phone is asking for less movement.
 *
 * The design system says to read it from `AccessibilityInfo` and to subscribe to
 * the change event rather than reading it once, "because the user can flip it
 * while the app is open". A gardener who turns it on mid-season is asking for
 * the next animation, not the next launch.
 *
 * The first read is asynchronous, so this answers `false` for one frame on a
 * phone that wants reduced motion. Every caller collapses a duration rather than
 * choosing a different end state, so the worst that costs is the tail of one
 * animation that was already running.
 *
 * @returns True while the operating system is asking for reduced motion.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let subscribed = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (subscribed) setReduced(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      subscribed = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
