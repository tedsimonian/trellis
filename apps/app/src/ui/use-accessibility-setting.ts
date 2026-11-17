import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export type AccessibilityChange = 'screenReaderChanged' | 'reduceMotionChanged';

/**
 * Says whether a phone accessibility setting is on, and follows it if it changes while the app is
 * open. It answers false until `AccessibilityInfo` has replied.
 *
 * @param read - Must keep one identity across renders, or the setting is read again on each render.
 */
export function useAccessibilitySetting(
  read: () => Promise<boolean>,
  change: AccessibilityChange,
): boolean {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let subscribed = true;
    void read().then((answer) => {
      if (subscribed) setEnabled(answer);
    });
    const subscription = AccessibilityInfo.addEventListener(change, setEnabled);
    return () => {
      subscribed = false;
      subscription.remove();
    };
  }, [read, change]);

  return enabled;
}
