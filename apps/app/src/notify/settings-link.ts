import { applicationId } from 'expo-application';
import { Linking, Platform } from 'react-native';

/**
 * The way out to the phone's own notification settings.
 *
 * Wiring, with no decision in it, which is the same shape `platform.ts` keeps
 * beside `asking.ts`. `screens-daily-message.html` gives the outlined control on
 * that screen this destination and states where it lands on each platform:
 * Android opens Trellis's own notification list, where the three channels the
 * notification set declares are switched one by one, and iOS opens Trellis's
 * page in Settings with Notifications a row on it. That is why the label says
 * *your phone settings* and never names a screen.
 *
 * **The card's own sketch reaches Android through `expo-intent-launcher`, and
 * this reaches it through React Native's own `Linking.sendIntent`.** The two
 * send the same intent with the same extra; the difference is that one of them
 * is a native module this app does not carry, and adding one moves the EAS
 * fingerprint and costs a rebuild for a call React Native already makes. Where
 * the phone has no activity for that intent, which some manufacturers' builds do
 * not, the app's own page in Settings is the honest second answer rather than a
 * control that did nothing.
 */

/**
 * Android's own action for one application's notification list.
 *
 * `android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS`, named as the
 * string the intent actually carries because `Linking.sendIntent` takes the
 * action by name rather than through a generated constant.
 */
const APP_NOTIFICATION_SETTINGS = 'android.settings.APP_NOTIFICATION_SETTINGS';

/**
 * The extra that says which application the list is for.
 *
 * `android.provider.Settings.EXTRA_APP_PACKAGE`. Without it the intent opens
 * nothing, because the screen is one application's list rather than a screen of
 * its own.
 */
const EXTRA_APP_PACKAGE = 'android.provider.extra.APP_PACKAGE';

/**
 * Opens the phone's own notification settings for this app.
 *
 * @returns Nothing, once the phone has been asked. A phone that refuses the
 *          notification list is sent to the app's own page instead.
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
