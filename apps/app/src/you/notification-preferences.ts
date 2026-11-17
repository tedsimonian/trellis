import {
  DIGEST_HOURS,
  clockHourSchema,
  NOTIFICATION_POLICY,
  notificationIsWanted,
  notificationKindSchema,
  type ClockHour,
  type NotificationAnswers,
  type NotificationKind,
} from '@trellis/domain';
import { z } from 'zod';

export type { NotificationAnswers };

export interface NotificationPreferences {
  readonly hourLocal: ClockHour;
  readonly answers: NotificationAnswers;
}

export const ACCOUNT_DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  hourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
  answers: {},
};

const answerRowSchema = z.object({ kind: notificationKindSchema, enabled: z.boolean() });

const notificationPreferencesRowSchema = z.object({
  digest_hour_local: clockHourSchema,
  notification_preferences: z.array(z.unknown()),
});

export const NOTIFICATION_PREFERENCES_COLUMNS =
  'digest_hour_local,notification_preferences(kind,enabled)';

export function notificationPreferencesFrom(row: unknown): NotificationPreferences {
  const parsed = notificationPreferencesRowSchema.safeParse(row);
  if (!parsed.success) return ACCOUNT_DEFAULT_NOTIFICATION_PREFERENCES;

  const answers: Partial<Record<NotificationKind, boolean>> = {};
  for (const stored of parsed.data.notification_preferences) {
    const answer = answerRowSchema.safeParse(stored);
    if (answer.success) answers[answer.data.kind] = answer.data.enabled;
  }
  return { hourLocal: parsed.data.digest_hour_local, answers };
}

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
