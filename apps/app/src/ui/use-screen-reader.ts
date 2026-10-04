import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useScreenReader(): boolean {
  const [reading, setReading] = useState(false);

  useEffect(() => {
    let subscribed = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((enabled) => {
      if (subscribed) setReading(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setReading);
    return () => {
      subscribed = false;
      subscription.remove();
    };
  }, []);

  return reading;
}
