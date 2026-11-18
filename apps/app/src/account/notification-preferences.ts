import { DIGEST_HOURS, notificationIsWanted, type NotificationKind } from '@trellis/domain';

import type { NotificationPreferences } from '../backend/profile';

export function wants(preferences: NotificationPreferences, kind: NotificationKind): boolean {
  return notificationIsWanted(kind, preferences.answers);
}

export function withNotification(
  preferences: NotificationPreferences,
  kind: NotificationKind,
  enabled: boolean,
): NotificationPreferences {
  return { ...preferences, answers: { ...preferences.answers, [kind]: enabled } };
}

export const CHOOSABLE_HOURS = DIGEST_HOURS;
