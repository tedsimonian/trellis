import { useSyncExternalStore } from 'react';

import { watchForeground } from '../device/app-state';
import { createForegroundProbe } from '../device/foreground-probe';
import type { PermissionState } from './asking';
import { readPermission } from './platform';

const appPermission = createForegroundProbe<PermissionState>({
  initial: 'unknown',
  ask: readPermission,
  whenAskFails: 'denied',
  watchForeground,
});

export function refreshNotificationPermission(): void {
  appPermission.refresh();
}

export function useNotificationPermission(): PermissionState {
  return useSyncExternalStore(appPermission.subscribe, appPermission.read);
}
