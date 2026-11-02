import * as Notifications from 'expo-notifications';

import { refreshNotificationPermission } from './use-permission';
import { openNotificationSettings } from './settings-link';

export async function turnOnNotifications(): Promise<void> {
  const { canAskAgain } = await Notifications.getPermissionsAsync();
  if (!canAskAgain) {
    await openNotificationSettings();
    return;
  }
  await Notifications.requestPermissionsAsync();
  refreshNotificationPermission();
}
