import {
  defaultUnitPreferences,
  temperatureUnitSchema,
  unitSystemSchema,
  TEMPERATURE_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
  type TemperatureUnit,
  type UnitPreferences,
  type UnitSystem,
} from '@trellis/domain';
import { z } from 'zod';

import { readDeviceRegion } from './profile';

/**
 * The two settings the gardener chooses, and where they are kept.
 *
 * Design system amendment A6: length and temperature are independent account
 * settings, and they are account settings by storage as well as by scope.
 * `profiles.length_unit_system` and `profiles.temperature_unit` are where the
 * answer lives, `set_unit_preferences` in migration 0035 is the write path, and
 * the device holds a copy of the account's answer so the app can draw before the
 * network has spoken. The copy is never the answer: it is cleared on sign
 * out along with everything else that belongs to a gardener, and the next sign
 * in reads the choice back off the account.
 *
 * It had to move. The server renders every notification and every stored task
 * sentence from those two columns, and while the phone kept the choice to
 * itself the columns held their own defaults, so a gardener whose app read
 * Fahrenheit was sent a frost warning in Celsius.
 *
 * This module holds only the parts that are pure, so they can be tested without a
 * device and without a database. `use-unit-preferences` is the store,
 * `unit-preferences-account` is the two calls it makes.
 */

/**
 * What a stored choice has to look like to be believed.
 *
 * Both halves come from the enumeration catalogue rather than being retyped, so a
 * value the catalogue drops stops being accepted here on the same day.
 */
export const unitPreferencesSchema = z.object({
  length: unitSystemSchema,
  temperature: temperatureUnitSchema,
});

/**
 * The region subtag of a language tag, when it carries one.
 *
 * The two-letter uppercase subtag is the ISO 3166-1 alpha-2 country, and the rest
 * of a tag is the language and the script. Written by hand rather than through
 * `Intl.Locale`, which Hermes does not always ship.
 *
 * @param locale - A BCP-47 language tag, such as `en-US` or `zh-Hant-TW`.
 * @returns The country code, or null when the tag names no region.
 */
export function regionFromLocale(locale: string): string | null {
  for (const subtag of locale.split(/[-_]/u)) {
    if (/^[A-Z]{2}$/u.test(subtag)) return subtag;
  }
  return null;
}

/**
 * What the gardener is shown before they have chosen anything.
 *
 * The amendment states the default by country, and the account has no country
 * until it has a location, so the phone's own region stands in. It is the same
 * signal a first-run onboarding would seed from, and the account's real country
 * replaces it the moment there is one.
 *
 * The locale comes from `readDeviceRegion`, which is what the profile row is
 * created from, so the units and the recorded locale can never disagree about
 * where the phone thinks it is. That does mean a runtime which cannot name its
 * own locale falls back to `en-US` and therefore to imperial, which is the same
 * answer the profile records for it.
 *
 * @returns The two settings, from the phone's region.
 */
export function deviceUnitPreferences(): UnitPreferences {
  return defaultUnitPreferences(regionFromLocale(readDeviceRegion().locale) ?? '');
}

/**
 * A stored choice, or the device default when there is nothing to believe.
 *
 * A malformed value is discarded rather than repaired: it can only come from a
 * hand-edited store or a shape this version no longer speaks, and the default is
 * always a safe answer.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The two settings.
 */
export function unitPreferencesFrom(stored: string | null): UnitPreferences {
  if (stored === null) return deviceUnitPreferences();
  try {
    return unitPreferencesSchema.parse(JSON.parse(stored));
  } catch {
    return deviceUnitPreferences();
  }
}

/**
 * The two columns this reads, named once so the read and the schema cannot
 * drift.
 */
export const UNIT_COLUMNS = 'length_unit_system,temperature_unit';

/**
 * What the account row looks like, with both halves able to say nothing.
 *
 * Nullable because migration 0035 made them nullable: null is an account nobody
 * has answered for, which is a different thing from an account that answered
 * metric, and only the first of the two is a seed waiting to be written.
 */
const accountRowSchema = z.object({
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
});

/**
 * PostgREST's own code for a function the schema cache does not carry.
 *
 * https://docs.postgrest.org/en/v12/references/errors.html
 */
const FUNCTION_NOT_IN_SCHEMA = 'PGRST202';

/**
 * Whether an answer to the asking call says the account has nowhere to put the
 * units.
 *
 * The code and never the message, because a message is prose a version of
 * PostgREST is free to reword and a code is the contract. Only this one code
 * degrades: a refused connection, a timeout and an expired session are
 * statements about the network or the session rather than about the schema, and
 * `unit-preferences-account.ts` says what the store does with each.
 *
 * @param error - Whatever the asking call answered with, if anything.
 * @returns True where the schema does not carry the write path at all.
 */
export function schemaHasNoUnitWritePath(error: { readonly code?: string } | null): boolean {
  return error?.code === FUNCTION_NOT_IN_SCHEMA;
}

/**
 * The status supabase-js reports for a request that never reached the server.
 *
 * Its own figure rather than a chosen one. This client is built without
 * `throwOnError`, so `PostgrestBuilder.then` catches a dropped request and
 * answers a reply of its own at this status, carrying an error whose code is the
 * empty string, instead of rejecting.
 */
const NEVER_REACHED_THE_SERVER = 0;

/**
 * The two statuses PostgREST answers before a request reaches the function.
 *
 * 401 is a session it would not accept and 403 is one it accepted and would not
 * let through, and each carries a real code of its own, `PGRST301` and `42501`.
 * So both look like an answer to a reader that only checks for a code, and
 * neither is the function answering: the request stopped at the door.
 */
const REFUSED_AT_THE_DOOR = [401, 403];

/** Whatever the asking call answered with, which is a reply either way. */
export interface AskingReply {
  readonly error: { readonly code?: string } | null;
  readonly status: number;
}

/**
 * Whether the server answered the asking call at all.
 *
 * Read before the code is, because only an answer that came back can say
 * anything about the schema. A dropped request is answered rather than raised by
 * this client, and its error carries no code, so a caller reading the code alone
 * would take a question the server never received for one it declined and would
 * report a write path that may not be there.
 *
 * A body PostgREST did not write, such as a proxy's own gateway page, carries no
 * code either and gets the same answer: whatever replied is not the thing being
 * asked.
 *
 * A refused session is the case the code alone gets wrong rather than misses. An
 * expired token comes back at 401 carrying `PGRST301` and a forbidden one at 403
 * carrying `42501`, so both are real codes on replies that never reached the
 * function, and reading them as an answer would record that the account carries
 * the units on the strength of a door being shut.
 *
 * @param reply - What the client answered with.
 * @returns True where PostgREST itself replied.
 */
export function askingWasAnswered(reply: AskingReply): boolean {
  if (reply.status === NEVER_REACHED_THE_SERVER) return false;
  if (REFUSED_AT_THE_DOOR.includes(reply.status)) return false;
  return reply.error === null || (reply.error.code ?? '') !== '';
}

/**
 * The gardener's choice, read out of whatever the profile row arrived as.
 *
 * Both halves or neither. A row holding one and not the other cannot be written
 * by `set_unit_preferences`, which takes both and refuses a null, so a half
 * answer is a row this build does not speak and it is read as no answer at all
 * rather than as half of one.
 *
 * Nothing here reads a value as a column default. A schema still carrying those
 * defaults has no write path either, and `schemaHasNoUnitWritePath` answers that
 * before this is ever called, so a metric and Celsius row is an ordinary answer
 * again.
 *
 * @param row - Whatever the read returned.
 * @returns The stored choice, or null where nobody has answered.
 */
export function accountUnitPreferencesFrom(row: unknown): UnitPreferences | null {
  const parsed = accountRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { length_unit_system: length, temperature_unit: temperature } = parsed.data;
  if (length === null || temperature === null) return null;
  return { length, temperature };
}

/** The next value in a vocabulary, wrapping at the end. */
function nextIn<T extends string>(values: readonly T[], current: T): T {
  const index = values.indexOf(current);
  return values[(index + 1) % values.length] ?? current;
}

/**
 * The other length system, which is what tapping the measurements row selects.
 *
 * Here rather than in the store, because it is a fact about a closed vocabulary
 * rather than about where the answer is kept, and because the store reaches the
 * database: a screen that only needs the next value must not have to load a
 * Supabase client to get it.
 *
 * @param current - What the row states now.
 * @returns What the next press moves it to.
 */
export function nextLengthSystem(current: UnitSystem): UnitSystem {
  return nextIn(UNIT_SYSTEM_VALUES, current);
}

/**
 * The other temperature scale.
 *
 * @param current - What the row states now.
 * @returns What the next press moves it to.
 */
export function nextTemperatureUnit(current: TemperatureUnit): TemperatureUnit {
  return nextIn(TEMPERATURE_UNIT_VALUES, current);
}
