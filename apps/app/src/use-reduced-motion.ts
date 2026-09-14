import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// `AccessibilityInfo.isReduceMotionEnabled` resolves asynchronously, so the first frame answers false on a phone that wants reduced motion, and the setting can be flipped while the app is open.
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
