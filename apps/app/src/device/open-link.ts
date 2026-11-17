import { Linking } from 'react-native';

/**
 * Opens the page in the phone's browser, and drops the failure when the phone will not open it.
 */
export function openLink(url: string): void {
  Linking.openURL(url).catch(() => undefined);
}
