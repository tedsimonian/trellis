import { send } from '@trellis/db/postgrest';
import {
  notificationIsWanted,
  notificationKindSchema,
  temperatureUnitSchema,
  unitPreferencesOf,
  unitSystemSchema,
  type NotificationAnswers,
  type NotificationKind,
  type UnitPreferences,
} from '@trellis/domain';
import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';
import { localHourIn } from '../timezone.js';

/**
 * Who is owed a daily message, and what address it goes to.
 *
 * The bucket is `profiles.timezone` and not `locations.timezone`, which is the
 * opposite of the pass in `read/due.ts` and deliberately so. A pass belongs to
 * a garden's own morning, because a Minneapolis bed does not become a Seoul bed
 * when its owner moves. A message belongs to the gardener's morning, because
 * seven o'clock is a promise about somebody's day and they are the somebody.
 * The same gardener with a bed in another country gets one message on their own
 * clock about a garden that was planned on its own.
 */

/**
 * One stored answer, as the embedded row arrives from PostgREST.
 *
 * A kind this build does not know about is a row a later build wrote, so it is
 * dropped rather than refused: every other answer on the row is still this
 * gardener's own, and refusing the whole read would take their morning message
 * away over a kind this deployment has never heard of.
 */
const answerRowSchema = z.object({ kind: notificationKindSchema, enabled: z.boolean() });

const digestRowSchema = z.object({
  id: z.uuid(),
  timezone: z.string().min(1),
  digest_hour_local: z.number().int().min(0).max(23),
  // Both nullable, which is migration 0035: null is what the row says when
  // nobody has answered yet, and `unitPreferencesOf` is what fills it in.
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
  notification_preferences: z.array(z.unknown()),
});

/**
 * The gardener's own answers, read out of the rows embedded under their profile.
 *
 * A profile with no rows answers nothing, which is the ordinary case: a kind is
 * stored only where somebody has answered it, and `notificationIsWanted` is
 * what reads that silence as the kind's own declared default.
 *
 * @param stored - Whatever the embedded array held.
 * @returns The answers this build can read.
 */
function answersFrom(stored: readonly unknown[]): NotificationAnswers {
  const answers: Partial<Record<NotificationKind, boolean>> = {};
  for (const row of stored) {
    const answer = answerRowSchema.safeParse(row);
    if (answer.success) answers[answer.data.kind] = answer.data.enabled;
  }
  return answers;
}

/** One gardener who wants the daily message, with everything needed to send it. */
export interface DigestSubscriber {
  readonly profileId: string;
  /** The gardener's own timezone, which the delivery hour is read against. */
  readonly timeZone: string;
  /** The hour of their own day they asked for. */
  readonly hourLocal: number;
  /** Their two unit settings, because a message can state a temperature. */
  readonly units: UnitPreferences;
  /**
   * What they have said about each kind of message.
   *
   * Carried rather than left behind, because `deliver` gates every send on it
   * and this read has the rows in hand: asking again per message would be a
   * second read of the answer this one already has.
   */
  readonly answers: NotificationAnswers;
}

/**
 * Every gardener who has the daily message switched on.
 *
 * The answer is a row in `notification_preferences` from migration 0051, and no
 * row is the kind's own declared default, so the question cannot be asked in
 * SQL at all: a `WHERE` clause would have to restate what an absent row means,
 * and the whole point of that table is that absence means what the catalogue
 * says rather than what a query remembers. So every profile is read with its
 * own answers embedded and `notificationIsWanted` decides, which is the same
 * reading the phone draws the row from.
 *
 * It filtered on `profiles.daily_digest_enabled` until 11 September 2026. That
 * column gated the two digest channels and gated the frost interrupt not at
 * all, which is the defect the captain's playtest of that day found; nothing
 * reads it now, and 0051 says so on the column itself.
 *
 * @param client - The database client.
 * @returns The subscribers who want the daily message, in a stable order.
 */
export async function readDigestSubscribers(
  client: EngineClient,
): Promise<readonly DigestSubscriber[]> {
  const rows = await readRows(
    'profiles',
    () =>
      client
        .from('profiles')
        .select(
          'id,timezone,digest_hour_local,length_unit_system,temperature_unit,notification_preferences(kind,enabled)',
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
      answers: answersFrom(row.notification_preferences),
    }))
    .filter((subscriber) => notificationIsWanted('daily_message', subscriber.answers));
}

/**
 * What one gardener has said about being reached.
 *
 * The interrupt path has no read of the profile row to carry this on, so it
 * asks for the answers alone. The digest path does not call it, because
 * `readDigestSubscribers` already has the rows.
 *
 * @param client - The database client.
 * @param profileId - The gardener.
 * @returns Their answers, which is nothing at all where they have answered none.
 */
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

/**
 * The subscribers whose own clock reads the hour they asked for.
 *
 * Pure, so the bucket rule is testable without a database and without waiting
 * for seven in the morning anywhere. The same shape `spacesDueAt` has, and for
 * the same reason: an hourly cron asks every bucket whether it is theirs.
 *
 * @param subscribers - Everyone who wants the daily message.
 * @param at - The instant the cron fired.
 * @returns Those due now, in the order they were given.
 */
export function subscribersDueAt(
  subscribers: readonly DigestSubscriber[],
  at: Date,
): readonly DigestSubscriber[] {
  return subscribers.filter(
    (subscriber) => localHourIn(subscriber.timeZone, at) === subscriber.hourLocal,
  );
}

const deviceRowSchema = z.object({ token: z.string().min(1) });

/**
 * Every address one gardener can be reached at.
 *
 * More than one is ordinary: a token belongs to an installation rather than to
 * a person, so a phone and a tablet are two rows and both have to be reached.
 * A rotated-away token stays here until the push service proves it dead, which
 * is what `forgetDeadTokens` acts on.
 *
 * @param client - The database client.
 * @param profileId - The gardener.
 * @returns Their tokens, most recently seen first.
 */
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

/**
 * Deletes the tokens the push service has reported dead.
 *
 * Migration 0012: "The sender is the only thing that ever learns this, from the
 * delivery receipt, and deleting the row is its job." Until this existed, a
 * rotated token stayed for ever and cost one dead row per rotation; now it
 * leaves the first time the service says the handset is not there.
 *
 * @param client - The database client.
 * @param tokens - The addresses the service refused.
 */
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
