import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Says whether the phone asks for reduced motion, and follows the setting if it changes while the app is open. It answers false until `AccessibilityInfo` has replied, so the first frame moves even on a phone that wants reduced motion.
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
