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
 * The two statuses PostgREST answers before a request reaches the function.
 *
 * 401 is a session it would not accept and 403 is one it accepted and would not
 * let through, and each carries a real code of its own, `PGRST301` and `42501`.
 * So both look like an answer to a reader that only checks for a code, and
 * neither is the function answering: the request stopped at the door.
 *
 * https://docs.postgrest.org/en/v12/references/errors.html
 */
const REFUSED_AT_THE_DOOR = [401, 403];

/**
 * The first status a request that reached the function can be refused in.
 *
 * PostgREST answers a request it carried as far as the schema in the 4xx range:
 * `PGRST202` for a function the schema cache does not carry comes back at 404,
 * and the function's own `P0001` refusal of the null half comes back at 400.
 * Both are the answer this call exists to read.
 *
 * https://docs.postgrest.org/en/v12/references/errors.html
 */
const REACHED_THE_FUNCTION_FROM = 400;

/**
 * The end of that range, exclusive, which is what puts every 5xx outside it.
 *
 * A 5xx is PostgREST's own connection layer failing in front of the schema
 * rather than the function answering: `PGRST003` is the pooled connection timing
 * out and `PGRST002` is the schema cache not loaded yet, and both come back at
 * 503. Each carries a real code on a reply that never reached the function, so
 * each would read as an answer about the schema to anything that checks only for
 * a code.
 *
 * https://docs.postgrest.org/en/v12/references/errors.html
 */
const REACHED_THE_FUNCTION_BEFORE = 500;

/** Whatever the asking call answered with, which is a reply either way. */
export interface AskingReply {
  readonly error: { readonly code?: string } | null;
  readonly status: number;
}

/**
 * Whether a status is one a request that reached the function is refused in.
 *
 * @param status - What the reply came back at.
 * @returns True where the function itself could have written the refusal.
 */
function reachedTheFunction(status: number): boolean {
  if (REFUSED_AT_THE_DOOR.includes(status)) return false;
  return status >= REACHED_THE_FUNCTION_FROM && status < REACHED_THE_FUNCTION_BEFORE;
}

/**
 * Whether the function itself answered the asking call.
 *
 * A positive test rather than a list of replies to refuse, because the refusals
 * cannot be enumerated: PostgREST answers in front of the schema as well as
 * through it, and most of those answers carry a real code of their own. So this
 * names the two shapes that are the function answering, and everything else is a
 * question that could not be put.
 *
 * The first is a reply carrying no error at all, which is the call going through
 * and not being refused.
 *
 * The second is a refusal in the 4xx range that carries a code, which is the
 * function's own `P0001` refusal of the null half at 400 and PostgREST's
 * `PGRST202` for a function it cannot find at 404, less the two statuses a
 * request is stopped at the door with.
 *
 * Four things fail that test and each of them used to pass one version of it. A
 * dropped request is answered rather than raised by this client, which is built
 * without `throwOnError`, so `PostgrestBuilder.then` catches the transport
 * failure and answers a reply of its own at status 0 whose code is the empty
 * string. A gateway's own page carries no code either, because its body is not
 * PostgREST's error shape. A 5xx carries a real code and is PostgREST's
 * connection layer rather than its schema, so a pool that has run out and a
 * schema cache that has not loaded both answer in front of the function. And a
 * refused session carries a real code on a reply that stopped at the door.
 *
 * Reading any of the four as an answer records that the account carries the
 * units on the strength of something that never asked. On an un-migrated project
 * that is the whole defect back again: the row is then read, and its two column
 * defaults are drawn over a gardener who has been reading imperial since their
 * first screen.
 *
 * @param reply - What the client answered with.
 * @returns True where the function itself answered.
 */
export function askingWasAnswered(reply: AskingReply): boolean {
  if (reply.error === null) return true;
  return reachedTheFunction(reply.status) && (reply.error.code ?? '') !== '';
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
