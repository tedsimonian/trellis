import { useIsFocused } from '@react-navigation/native';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';

export function useHardwareBack(onBack: (() => void) | null): void {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || onBack === null) return undefined;
    const watch = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => {
      watch.remove();
    };
  }, [focused, onBack]);
}
