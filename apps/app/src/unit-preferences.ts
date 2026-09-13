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
 * and the function's own refusal of a value it will not take comes back at 400.
 * Both are the account answering, which is what this exists to read.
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

/**
 * Whatever a call against the write path answered with, which is a reply either
 * way.
 *
 * One shape for both calls that make one. The asking call and the write itself
 * ask the same question of their reply, which is whether the function answered
 * at all, so a second shape here would be a second place for the two to disagree
 * about the same wire.
 */
export interface AccountReply {
  readonly error: { readonly code?: string; readonly message?: string } | null;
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
 * function's own refusal at 400 and PostgREST's `PGRST202` for a function it
 * cannot find at 404, less the two statuses a request is stopped at the door
 * with.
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
 * Reading any of the four as an answer reports the account judging a press it
 * never heard. A garden is a place with no signal in it, so that is the ordinary
 * case rather than a corner: the gardener would read a failure card for a press
 * that stopped at the phone, about an account that still holds what it always
 * did.
 *
 * @param reply - What the client answered with.
 * @returns True where the function itself answered.
 */
export function askingWasAnswered(reply: AccountReply): boolean {
  if (reply.error === null) return true;
  return reachedTheFunction(reply.status) && (reply.error.code ?? '') !== '';
}

/**
 * The status this client writes on a reply no server ever sent.
 *
 * `PostgrestBuilder.then` catches a transport failure and an aborted timeout
 * alike and answers a reply of its own, at status 0 with an empty code. Nothing
 * on the wire carries a nought, so it is the one status that is this client
 * speaking rather than something at the other end.
 *
 * https://docs.postgrest.org/en/v12/references/errors.html
 */
const NOBODY_REPLIED = 0;

/**
 * Whether the database itself answered a plain read of a table.
 *
 * **The same wire, a different question, and which one you are asking is which
 * caller you are.** `askingWasAnswered` above is about a `SECURITY DEFINER`
 * function, so it reads 401 and 403 as a request stopped at the door in front of
 * that function: the function never heard the press, and a press the account has
 * not judged is a press this phone still owes. There is no function in front of
 * a table read, so those two statuses are the database itself: a 401 is it
 * refusing the session and a 403 is it refusing the read under its own grants
 * and policies. Reading either as a request that never arrived is what told the
 * captain on 1 September 2026 to come back when they were in range, over a
 * policy refusal that no amount of walking about could ever clear.
 *
 * So this is deliberately not a list of statuses either. Two shapes are the
 * database answering: a reply carrying no error at all, and a reply carrying
 * both a status something sent and a code of its own, which covers a 400, a 401
 * with `PGRST301`, a 403 with `42501`, a 404 with `PGRST202` and every 5xx
 * PostgREST writes out of its own connection layer. What is left is a reply that
 * reached no database: the one this client writes for itself at status 0 with an
 * empty code, and a gateway's own page, which carries a status and no code
 * because its body is not PostgREST's error shape. Those are what a phone in a
 * garden gets.
 *
 * **What a reply the database wrote then means is the caller's to say, and this
 * does not say it.** Some of what reaches there is the database refusing the
 * read for good and the rest is trouble a second press may get past, which is
 * the difference between a gardener being shut out and a gardener pressing again
 * in a moment. `faultOfAnsweredRead` in `garden/restore.ts` is where that is
 * claimed, and it is claimed on the code rather than on the status, because one
 * status carries both. Widening this into a list of statuses would answer one
 * road's second question inside a predicate that two roads read.
 *
 * It lives here rather than beside its caller because this module is where this
 * repository reads a PostgREST reply, and a second reading in a second file is a
 * second place for the two to disagree about one wire.
 *
 * @param reply - What the client answered with.
 * @returns True where the database itself wrote the reply.
 */
export function readWasAnswered(reply: AccountReply): boolean {
  if (reply.error === null) return true;
  return reply.status !== NOBODY_REPLIED && (reply.error.code ?? '') !== '';
}

/**
 * What became of one attempt to store the two units on the account.
 *
 * Three outcomes rather than two, and the third is the whole of this slice. A
 * garden is a place with no signal in it, so a write that never reached the
 * account is the ordinary case rather than a corner: it says nothing about what
 * the account holds, so the press stays owed and the gardener is told nothing.
 * A refusal is the account itself answering, which is a fact worth saying out
 * loud once.
 *
 * It is the shape `record/send.ts` already gives the answer log's own sends, and
 * for the same reason: the two failures are not degrees of one thing, and only
 * one of them is worth reporting.
 */
export type UnitWriteOutcome =
  | { readonly kind: 'stored' }
  /** The account answered, and would not take it. */
  | { readonly kind: 'refused'; readonly reason: string }
  /** The request stopped in front of the account, so it said nothing at all. */
  | { readonly kind: 'unreachable'; readonly reason: string };

/** What a reply with no message of its own is reported as. */
const UNIT_WRITE_SAID_NOTHING = 'The account did not say what it made of the units.';

/**
 * What a reply to the write path means.
 *
 * The question is `askingWasAnswered`'s own, put about a different call: did the
 * function itself answer, or did the request stop in front of it. One rule and
 * one reading, because a second list of statuses and codes here is a second
 * place for them to disagree about the same reply. A dropped request, a
 * gateway's own page, a refused session and a pool that has run out all reply
 * without the function ever hearing the write, and each of them is a press this
 * phone still owes rather than one the account has judged.
 *
 * @param reply - What the client answered with.
 * @returns Stored, refused, or never delivered.
 */
export function unitWriteOutcomeFrom(reply: AccountReply): UnitWriteOutcome {
  if (reply.error === null) return { kind: 'stored' };
  const reason = reply.error.message ?? UNIT_WRITE_SAID_NOTHING;
  return askingWasAnswered(reply) ? { kind: 'refused', reason } : { kind: 'unreachable', reason };
}

/**
 * The press the account has not heard yet, or nothing.
 *
 * Held apart from the copy of the account's own answer, which is what
 * `unitPreferencesFrom` reads: that one is a cache of what the account holds and
 * this one is an answer on its way there. A press made in a garden with no
 * signal is kept here until the account takes it, which is what stops it being
 * lost between the gardener pressing a row and a bar of signal coming back.
 *
 * A malformed value is discarded rather than repaired, exactly as the copy
 * beside it is. It costs one press, which is the same thing the store would have
 * lost before this key existed.
 *
 * @param stored - Whatever came out of device storage, including null.
 * @returns The press still owed, or null where none is.
 */
export function owedPressFrom(stored: string | null): UnitPreferences | null {
  if (stored === null) return null;
  try {
    return unitPreferencesSchema.parse(JSON.parse(stored));
  } catch {
    return null;
  }
}

/**
 * Whether two answers are the same answer.
 *
 * Both halves, because both are stored and the account takes them in one call.
 *
 * @param left - One answer.
 * @param right - The other.
 * @returns True where they say the same thing.
 */
export function sameUnits(left: UnitPreferences, right: UnitPreferences): boolean {
  return left.length === right.length && left.temperature === right.temperature;
}

/**
 * The gardener's choice, read out of whatever the profile row arrived as.
 *
 * Both halves or neither. A row holding one and not the other cannot be written
 * by `set_unit_preferences`, which takes both and refuses a null, so a half
 * answer is a row this build does not speak and it is read as no answer at all
 * rather than as half of one.
 *
 * Nothing here reads a value as a column default, because after 0035 there are
 * none: the migration drops both, so metric and Celsius in this row is a
 * gardener's own answer and null is nobody having given one. A project that has
 * not taken 0035 still carries `0002`'s `metric` and `0009`'s `celsius`, and
 * this would read them as an answer; `supabase migration list --linked` is what
 * says whether a project is behind, and `use-unit-preferences.ts` says why that is the check
 * rather than a question the app asks on every launch.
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
