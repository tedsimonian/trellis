import {
  defaultUnitPreferences,
  temperatureUnitSchema,
  unitSystemSchema,
  type UnitPreferences,
} from '@trellis/domain';
import { z } from 'zod';

import { readDeviceRegion } from './profile';

/**
 * The two settings the gardener chooses, and where they are kept.
 *
 * Design system amendment A6: length and temperature are independent account
 * settings. They are account settings by scope rather than by storage: they apply
 * to the whole account rather than to one space, which is what the amendment
 * means, and `profiles.length_unit_system` and `profiles.temperature_unit` are
 * where they land. `ensure_profile` creates the row but deliberately never amends
 * one, and the signed-in client holds no UPDATE privilege anywhere, so until the
 * slice that first writes this database at run time exists, the choice is kept on
 * the device and read from there.
 *
 * This module holds only the parts that are pure, so they can be tested without a
 * device. `use-unit-preferences` is the storage and the hook.
 */

/**
 * The storage key, carrying its own version.
 *
 * A stored shape that changes gets a new key rather than a migration, because the
 * value is a preference a gardener can restate in one tap and not data worth
 * rescuing.
 */
export const UNIT_PREFERENCES_KEY = 'trellis.unit-preferences.v1';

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
 * The word a settings row shows for one of these values.
 *
 * The design system's You screen draws the measurements row as `Metric`, which is
 * the catalogue's own value with a capital letter, so the label is derived rather
 * than kept in a second list that could disagree with the vocabulary. The day a
 * value needs a word that is not its own name, the design system names it and
 * this becomes a lookup.
 *
 * @param value - A value from either unit vocabulary.
 * @returns That value as the row states it.
 */
export function settingValueLabel(value: string): string {
  return `${value.slice(0, 1).toUpperCase()}${value.slice(1)}`;
}
