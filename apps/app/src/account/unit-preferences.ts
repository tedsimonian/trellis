import {
  defaultUnitPreferences,
  temperatureUnitSchema,
  unitSystemSchema,
  type UnitPreferences,
} from '@trellis/domain';
import { z } from 'zod';

import { readDeviceRegion } from './profile';

const unitPreferencesSchema = z.object({
  length: unitSystemSchema,
  temperature: temperatureUnitSchema,
});

/**
 * Reads the country out of a locale by hand, because Hermes does not always ship `Intl.Locale`.
 */
function regionFromLocale(locale: string): string | null {
  for (const subtag of locale.split(/[-_]/u)) {
    if (/^[A-Z]{2}$/u.test(subtag)) return subtag;
  }
  return null;
}

export function deviceUnitPreferences(): UnitPreferences {
  return defaultUnitPreferences(regionFromLocale(readDeviceRegion().locale) ?? '');
}

export function unitPreferencesFrom(stored: string | null): UnitPreferences {
  if (stored === null) return deviceUnitPreferences();
  try {
    return unitPreferencesSchema.parse(JSON.parse(stored));
  } catch {
    return deviceUnitPreferences();
  }
}

export const UNIT_COLUMNS = 'length_unit_system,temperature_unit';

const accountRowSchema = z.object({
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
});

const REFUSED_AT_THE_DOOR = [401, 403];

const REACHED_THE_FUNCTION_FROM = 400;

const REACHED_THE_FUNCTION_BEFORE = 500;

export interface AccountReply {
  readonly error: { readonly code?: string; readonly message?: string } | null;
  readonly status: number;
}

/**
 * Tells whether PostgREST carried a call as far as the function. PostgREST itself answers 401 and
 * 403 for a session it turns away, and 503 and 504 when its schema cache or a pooled connection
 * fails; the rest of the 4xx range is the function refusing a value, or a function the schema
 * cache does not carry.
 */
function reachedTheFunction(status: number): boolean {
  if (REFUSED_AT_THE_DOOR.includes(status)) return false;
  return status >= REACHED_THE_FUNCTION_FROM && status < REACHED_THE_FUNCTION_BEFORE;
}

function askingWasAnswered(reply: AccountReply): boolean {
  if (reply.error === null) return true;
  return reachedTheFunction(reply.status) && (reply.error.code ?? '') !== '';
}

const NOBODY_REPLIED = 0;

/**
 * Tells whether the account answered a read. postgrest-js turns a transport failure or a timeout
 * into a reply of its own, at status 0 with an empty code, which no server answer carries.
 */
export function readWasAnswered(reply: AccountReply): boolean {
  if (reply.error === null) return true;
  return reply.status !== NOBODY_REPLIED && (reply.error.code ?? '') !== '';
}

export type UnitWriteOutcome =
  | { readonly kind: 'stored' }
  | { readonly kind: 'refused'; readonly reason: string }
  | { readonly kind: 'unreachable'; readonly reason: string };

const UNIT_WRITE_SAID_NOTHING = 'The account did not say what it made of the units.';

export function unitWriteOutcomeFrom(reply: AccountReply): UnitWriteOutcome {
  if (reply.error === null) return { kind: 'stored' };
  const reason = reply.error.message ?? UNIT_WRITE_SAID_NOTHING;
  return askingWasAnswered(reply) ? { kind: 'refused', reason } : { kind: 'unreachable', reason };
}

export function owedPressFrom(stored: string | null): UnitPreferences | null {
  if (stored === null) return null;
  try {
    return unitPreferencesSchema.parse(JSON.parse(stored));
  } catch {
    return null;
  }
}

export function sameUnits(left: UnitPreferences, right: UnitPreferences): boolean {
  return left.length === right.length && left.temperature === right.temperature;
}

/**
 * Reads the units an account row holds, or null when nobody has answered for the account. Neither
 * column has a database default and `set_unit_preferences` refuses a null, so a null is never a
 * default.
 */
export function accountUnitPreferencesFrom(row: unknown): UnitPreferences | null {
  const parsed = accountRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { length_unit_system: length, temperature_unit: temperature } = parsed.data;
  if (length === null || temperature === null) return null;
  return { length, temperature };
}
