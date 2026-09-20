import type React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export interface SafeAreaProps {
  readonly children: React.ReactNode;
}

// `react-native-safe-area-context` measures `env(safe-area-inset-*)`, and a desktop browser answers zero to all four.
export function SafeArea({ children }: SafeAreaProps): React.JSX.Element {
  return <SafeAreaProvider>{children}</SafeAreaProvider>;
}
