import { send } from '@trellis/db/postgrest';
import {
  clockHourSchema,
  dateOrderOf,
  notificationIsWanted,
  notificationKindSchema,
  temperatureUnitSchema,
  unitPreferencesOf,
  unitSystemSchema,
  type ClockHour,
  type DateOrder,
  type NotificationAnswers,
  type NotificationKind,
  type UnitPreferences,
} from '@trellis/domain';
import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';
import { localHourIn } from '../timezone.js';

const answerRowSchema = z.object({ kind: notificationKindSchema, enabled: z.boolean() });

const digestRowSchema = z.object({
  id: z.uuid(),
  timezone: z.string().min(1),
  locale: z.string().min(1),
  digest_hour_local: clockHourSchema,
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
  notification_preferences: z.array(z.unknown()),
});

function answersFrom(stored: readonly unknown[]): NotificationAnswers {
  const answers: Partial<Record<NotificationKind, boolean>> = {};
  for (const row of stored) {
    const answer = answerRowSchema.safeParse(row);
    if (answer.success) answers[answer.data.kind] = answer.data.enabled;
  }
  return answers;
}

export interface DigestSubscriber {
  readonly profileId: string;
  readonly timeZone: string;
  readonly hourLocal: ClockHour;
  readonly units: UnitPreferences;
  readonly dateOrder: DateOrder;
  readonly answers: NotificationAnswers;
}

export async function readDigestSubscribers(
  client: EngineClient,
): Promise<readonly DigestSubscriber[]> {
  const rows = await readRows(
    'profiles',
    () =>
      client
        .from('profiles')
        .select(
          'id,timezone,locale,digest_hour_local,length_unit_system,temperature_unit,notification_preferences(kind,enabled)',
        )
        .order('id'),
    digestRowSchema,
  );
  return rows
    .map((row) => ({
      profileId: row.id,
      timeZone: row.timezone,
      hourLocal: row.digest_hour_local,
      units: unitPreferencesOf(row.length_unit_system, row.temperature_unit),
      dateOrder: dateOrderOf(row.locale),
      answers: answersFrom(row.notification_preferences),
    }))
    .filter((subscriber) => notificationIsWanted('daily_message', subscriber.answers));
}

export async function readNotificationAnswers(
  client: EngineClient,
  profileId: string,
): Promise<NotificationAnswers> {
  const rows = await readRows(
    'notification_preferences',
    () =>
      client
        .from('notification_preferences')
        .select('kind,enabled')
        .eq('profile_id', profileId)
        .order('kind'),
    answerRowSchema,
  );
  return answersFrom(rows);
}

export function subscribersDueAt(
  subscribers: readonly DigestSubscriber[],
  at: Date,
): readonly DigestSubscriber[] {
  return subscribers.filter(
    (subscriber) => localHourIn(subscriber.timeZone, at) === subscriber.hourLocal,
  );
}

const deviceRowSchema = z.object({ token: z.string().min(1) });

export async function readPushTokens(
  client: EngineClient,
  profileId: string,
): Promise<readonly string[]> {
  const rows = await readRows(
    'push_devices',
    () =>
      client
        .from('push_devices')
        .select('token')
        .eq('profile_id', profileId)
        .order('last_seen_at', { ascending: false }),
    deviceRowSchema,
  );
  return rows.map((row) => row.token);
}

export async function forgetDeadTokens(
  client: EngineClient,
  tokens: readonly string[],
): Promise<void> {
  if (tokens.length === 0) return;
  await send('push_devices', () =>
    client
      .from('push_devices')
      .delete()
      .in('token', [...tokens]),
  );
}
