import { applicationId } from 'expo-application';
import { Linking, Platform } from 'react-native';

const APP_NOTIFICATION_SETTINGS = 'android.settings.APP_NOTIFICATION_SETTINGS';

const EXTRA_APP_PACKAGE = 'android.provider.extra.APP_PACKAGE';

/**
 * Opens this app's notification settings, or the app's settings page off Android and on the
 * manufacturers' builds that carry no activity for that intent.
 */
export async function openNotificationSettings(): Promise<void> {
  if (Platform.OS !== 'android' || applicationId === null) {
    await Linking.openSettings();
    return;
  }
  try {
    await Linking.sendIntent(APP_NOTIFICATION_SETTINGS, [
      { key: EXTRA_APP_PACKAGE, value: applicationId },
    ]);
  } catch {
    await Linking.openSettings();
  }
}
