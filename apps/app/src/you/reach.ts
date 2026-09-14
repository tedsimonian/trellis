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

export interface Reach {
  readonly hourLocal: ClockHour;
  readonly answers: NotificationAnswers;
}

export const ACCOUNT_DEFAULT_REACH: Reach = {
  hourLocal: NOTIFICATION_POLICY.quietHoursEndLocal,
  answers: {},
};

const answerRowSchema = z.object({ kind: notificationKindSchema, enabled: z.boolean() });

// PostgREST returns an embedded relation as an array under its own name, one element per row.
const reachRowSchema = z.object({
  digest_hour_local: clockHourSchema,
  notification_preferences: z.array(z.unknown()),
});

export const REACH_COLUMNS = 'digest_hour_local,notification_preferences(kind,enabled)';

export function reachFrom(row: unknown): Reach {
  const parsed = reachRowSchema.safeParse(row);
  if (!parsed.success) return ACCOUNT_DEFAULT_REACH;

  const answers: Partial<Record<NotificationKind, boolean>> = {};
  for (const stored of parsed.data.notification_preferences) {
    const answer = answerRowSchema.safeParse(stored);
    if (answer.success) answers[answer.data.kind] = answer.data.enabled;
  }
  return { hourLocal: parsed.data.digest_hour_local, answers };
}

export function wants(reach: Reach, kind: NotificationKind): boolean {
  return notificationIsWanted(kind, reach.answers);
}

export function withNotification(reach: Reach, kind: NotificationKind, enabled: boolean): Reach {
  return { ...reach, answers: { ...reach.answers, [kind]: enabled } };
}

export const CHOOSABLE_HOURS = DIGEST_HOURS;
