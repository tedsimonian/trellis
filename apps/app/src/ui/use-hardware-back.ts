import { useIsFocused } from '@react-navigation/native';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';

export interface BackPressOptions {
  readonly active?: boolean;
  readonly consumeWhenNull?: boolean;
}

/**
 * Runs `onBack` on Android's hardware Back while `active`. It reads no navigation state, so a screen
 * outside the navigator can use it.
 *
 * @param onBack - Null leaves Back to the system, unless `consumeWhenNull` swallows the press.
 */
export function useBackPress(
  onBack: (() => void) | null,
  { active = true, consumeWhenNull = false }: BackPressOptions = {},
): void {
  useEffect(() => {
    if (!active || (onBack === null && !consumeWhenNull)) return undefined;
    const watch = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack?.();
      return true;
    });
    return () => {
      watch.remove();
    };
  }, [active, onBack, consumeWhenNull]);
}

export function useHardwareBack(onBack: (() => void) | null): void {
  const focused = useIsFocused();
  useBackPress(onBack, { active: focused });
}
