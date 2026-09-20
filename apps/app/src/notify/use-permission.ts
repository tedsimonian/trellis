import { useSyncExternalStore } from 'react';

import { watchForeground } from '../device/device-signals';
import type { PermissionState } from './asking';
import { createPermissionWatch, type PermissionSource } from './permission-watch';
import { readPermission } from './platform';

const deviceSource: PermissionSource = { read: readPermission, watchForeground };

const appPermission = createPermissionWatch(deviceSource);

export function refreshNotificationPermission(): void {
  appPermission.refresh();
}

export function useNotificationPermission(): PermissionState {
  return useSyncExternalStore(appPermission.subscribe, appPermission.read);
}
