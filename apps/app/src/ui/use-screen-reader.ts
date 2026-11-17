import { AccessibilityInfo } from 'react-native';

import { useAccessibilitySetting } from './use-accessibility-setting';

function readScreenReader(): Promise<boolean> {
  return AccessibilityInfo.isScreenReaderEnabled();
}

export function useScreenReader(): boolean {
  return useAccessibilitySetting(readScreenReader, 'screenReaderChanged');
}
