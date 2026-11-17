import { supabase } from '../backend/supabase';
import {
  NOTIFICATION_PREFERENCES_COLUMNS,
  notificationPreferencesFrom,
  type NotificationPreferences,
} from './notification-preferences';

/**
 * Reads the signed-in gardener's notification preferences. The select names no profile, because row level security limits `profiles` and its embedded `notification_preferences` to the caller's own row.
 */
export async function readNotificationPreferences(): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from('profiles')
    .select(NOTIFICATION_PREFERENCES_COLUMNS)
    .maybeSingle();
  if (error !== null) throw new Error(error.message);
  return notificationPreferencesFrom(data);
}

/**
 * Saves the signed-in gardener's notification preferences through `set_notification_preferences`, a `SECURITY DEFINER` function that takes the profile from the session, because the signed-in role cannot write to `profiles` or `notification_preferences`.
 */
export async function writeNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<void> {
  const { error } = await supabase.rpc('set_notification_preferences', {
    p_answers: preferences.answers,
    p_hour: preferences.hourLocal,
  });
  if (error !== null) throw new Error(error.message);
}
