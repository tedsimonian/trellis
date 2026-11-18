import { AppState } from 'react-native';

import type { Unwatch } from './broadcast';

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
