import type React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export interface SafeAreaProps {
  readonly children: React.ReactNode;
}

export function SafeArea({ children }: SafeAreaProps): React.JSX.Element {
  return <SafeAreaProvider>{children}</SafeAreaProvider>;
}
