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
 * The pair migration 0009 put in both columns for every profile ever created:
 * `unit_system NOT NULL DEFAULT 'metric'` and
 * `temperature_unit NOT NULL DEFAULT 'celsius'`.
 *
 * It is read as nobody having answered, because migration 0034 is written and
 * unapplied and cannot be applied yet: 0033 fails against the development
 * project, which is filed as `trellis-development-schema-behind-invisibly`. So
 * this build has to be correct against a project still carrying 0009's columns
 * on its own merits rather than because somebody remembers to migrate first.
 * On such a project every row reads exactly this pair, and taking it as a
 * choice would draw metric over the imperial every gardener in the United
 * States and Canada has been reading, on the first launch and with no press
 * behind it.
 *
 * The cost, which the captain accepted on 22 August 2026: a gardener who really
 * did choose metric and Celsius cannot be told apart from an account nobody has
 * asked, so their choice is seeded back up from this handset's copy rather than
 * read back off the account, and it is the region default that stands on a
 * phone that has never seen it. The guard goes when 0034 lands.
 */
const PRE_MIGRATION_COLUMN_DEFAULTS: UnitPreferences = {
  length: 'metric',
  temperature: 'celsius',
};

/** Whether a row holds exactly what those column defaults put there. */
function isPreMigrationDefault(length: UnitSystem, temperature: TemperatureUnit): boolean {
  return (
    length === PRE_MIGRATION_COLUMN_DEFAULTS.length &&
    temperature === PRE_MIGRATION_COLUMN_DEFAULTS.temperature
  );
}

/**
 * The gardener's choice, read out of whatever the profile row arrived as.
 *
 * Both halves or neither. A row holding one and not the other cannot be written
 * by `set_unit_preferences`, which takes both and refuses a null, so a half
 * answer is a row this build does not speak and it is read as no answer at all
 * rather than as half of one.
 *
 * A row reading exactly metric and Celsius is nobody having answered too, for
 * as long as 0034 is unapplied. See `PRE_MIGRATION_COLUMN_DEFAULTS`.
 *
 * @param row - Whatever the read returned.
 * @returns The stored choice, or null where nobody has answered.
 */
export function accountUnitPreferencesFrom(row: unknown): UnitPreferences | null {
  const parsed = accountRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { length_unit_system: length, temperature_unit: temperature } = parsed.data;
  if (length === null || temperature === null) return null;
  if (isPreMigrationDefault(length, temperature)) return null;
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
