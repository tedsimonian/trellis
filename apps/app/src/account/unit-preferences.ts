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
