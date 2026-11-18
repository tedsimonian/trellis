import {
  clockHourSchema,
  NOTIFICATION_POLICY,
  notificationKindSchema,
  positiveIntSchema,
  temperatureUnitSchema,
  TIME_INVESTMENT_UNTIL_ASKED,
  timePeriodSchema,
  timeUnitSchema,
  unitSystemSchema,
  type AuthProvider,
  type ClockHour,
  type NotificationAnswers,
  type NotificationKind,
  type TimeInvestment,
  type UnitPreferences,
} from '@trellis/domain';
import { z } from 'zod';

import { postOnce, type RpcAnswer } from './post-once';
import { askingWasAnswered, type AccountReply } from './replies';
import { supabase } from './supabase';

export interface EnsureProfileArgs {
  readonly p_timezone: string;
  readonly p_locale: string;
  readonly p_provider: AuthProvider;
}

export async function postEnsureProfile(args: EnsureProfileArgs): Promise<RpcAnswer> {
  const { error } = await supabase.rpc('ensure_profile', args);
  return { error };
}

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

const NOTIFICATION_PREFERENCES_COLUMNS = 'digest_hour_local,notification_preferences(kind,enabled)';

function notificationPreferencesFrom(row: unknown): NotificationPreferences {
  const parsed = notificationPreferencesRowSchema.safeParse(row);
  if (!parsed.success) return ACCOUNT_DEFAULT_NOTIFICATION_PREFERENCES;

  const answers: Partial<Record<NotificationKind, boolean>> = {};
  for (const stored of parsed.data.notification_preferences) {
    const answer = answerRowSchema.safeParse(stored);
    if (answer.success) answers[answer.data.kind] = answer.data.enabled;
  }
  return { hourLocal: parsed.data.digest_hour_local, answers };
}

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

export const ACCOUNT_DEFAULT_TIME_INVESTMENT: TimeInvestment = TIME_INVESTMENT_UNTIL_ASKED;

const timeInvestmentRowSchema = z.object({
  time_investment_amount: positiveIntSchema,
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});

const TIME_INVESTMENT_COLUMNS =
  'time_investment_amount, time_investment_unit, time_investment_period';

function timeInvestmentFrom(row: unknown): TimeInvestment {
  const parsed = timeInvestmentRowSchema.safeParse(row);
  if (!parsed.success) return ACCOUNT_DEFAULT_TIME_INVESTMENT;
  return {
    amount: parsed.data.time_investment_amount,
    unit: parsed.data.time_investment_unit,
    period: parsed.data.time_investment_period,
  };
}

/**
 * Reads the signed-in gardener's time investment. The select names no profile, because row level security limits `profiles` to the caller's own row.
 */
export async function readTimeInvestment(): Promise<TimeInvestment> {
  const { data, error } = await supabase
    .from('profiles')
    .select(TIME_INVESTMENT_COLUMNS)
    .maybeSingle();
  if (error !== null) throw new Error(error.message);
  return timeInvestmentFrom(data);
}

/**
 * Saves the signed-in gardener's time investment through `set_time_investment`, a `SECURITY DEFINER` function that takes the profile from the session, because the signed-in role cannot write to `profiles`.
 */
export async function writeTimeInvestment(investment: TimeInvestment): Promise<void> {
  const { error } = await supabase.rpc('set_time_investment', {
    p_amount: investment.amount,
    p_unit: investment.unit,
    p_period: investment.period,
  });
  if (error !== null) throw new Error(error.message);
}

const UNIT_COLUMNS = 'length_unit_system,temperature_unit';

const unitRowSchema = z.object({
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
});

/**
 * Reads the units an account row holds, or null when nobody has answered for the account. Neither
 * column has a database default and `set_unit_preferences` refuses a null, so a null is never a
 * default.
 */
function accountUnitPreferencesFrom(row: unknown): UnitPreferences | null {
  const parsed = unitRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { length_unit_system: length, temperature_unit: temperature } = parsed.data;
  if (length === null || temperature === null) return null;
  return { length, temperature };
}

type UnitWriteOutcome =
  | { readonly kind: 'stored' }
  | { readonly kind: 'refused'; readonly reason: string }
  | { readonly kind: 'unreachable'; readonly reason: string };

const UNIT_WRITE_SAID_NOTHING = 'The account did not say what it made of the units.';

function unitWriteOutcomeFrom(reply: AccountReply): UnitWriteOutcome {
  if (reply.error === null) return { kind: 'stored' };
  const reason = reply.error.message ?? UNIT_WRITE_SAID_NOTHING;
  return askingWasAnswered(reply) ? { kind: 'refused', reason } : { kind: 'unreachable', reason };
}

export async function readUnitPreferences(): Promise<UnitPreferences | null> {
  const { data, error } = await supabase.from('profiles').select(UNIT_COLUMNS).maybeSingle();
  if (error !== null) throw new Error(error.message);
  return accountUnitPreferencesFrom(data);
}

export async function writeUnitPreferences(
  preferences: UnitPreferences,
): Promise<UnitWriteOutcome> {
  const reply = await supabase.rpc('set_unit_preferences', {
    p_length: preferences.length,
    p_temperature: preferences.temperature,
  });
  return unitWriteOutcomeFrom(reply);
}

export async function purgeProfile(profile: string): Promise<RpcAnswer> {
  return await postOnce('purge_profile', { p_profile: profile });
}

export async function registerPushDevice(token: string): Promise<RpcAnswer> {
  const { error } = await supabase.rpc('register_push_device', { p_token: token });
  return { error };
}
