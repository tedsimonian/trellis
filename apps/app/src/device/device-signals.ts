import { AppState } from 'react-native';

import type { Unwatch } from './signals';

// AppState reports 'active' only when the app is in front of somebody, and every other status is it leaving: https://reactnative.dev/docs/appstate
export function watchForeground(onForeground: () => void): Unwatch {
  const subscription = AppState.addEventListener('change', (status) => {
    if (status === 'active') onForeground();
  });
  return () => {
    subscription.remove();
  };
}

export function watchLeaving(onLeaving: () => void): Unwatch {
  const subscription = AppState.addEventListener('change', (status) => {
    if (status !== 'active') onLeaving();
  });
  return () => {
    subscription.remove();
  };
}

export function schedule(onDue: () => void, delayMs: number): Unwatch {
  const timer = setTimeout(onDue, delayMs);
  return () => {
    clearTimeout(timer);
  };
}
