import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  TEMPERATURE_UNIT_VALUES,
  UNIT_SYSTEM_VALUES,
  type TemperatureUnit,
  type UnitPreferences,
  type UnitSystem,
} from '@trellis/domain';
import { useEffect, useState } from 'react';

import {
  UNIT_PREFERENCES_KEY,
  deviceUnitPreferences,
  unitPreferencesFrom,
} from './unit-preferences';

/**
 * The two settings, and the two ways to change one.
 *
 * Separate setters rather than one that takes a whole object, because the whole
 * point of amendment A6 is that the two are independent: a gardener moving
 * temperature to Celsius must not be able to move length by accident.
 */
export interface UnitPreferencesHandle {
  readonly preferences: UnitPreferences;
  /** True once device storage has been read, so a stored choice does not flash. */
  readonly ready: boolean;
  readonly setLength: (value: UnitSystem) => void;
  readonly setTemperature: (value: TemperatureUnit) => void;
}

/** The next value in a vocabulary, wrapping at the end. */
function nextIn<T extends string>(values: readonly T[], current: T): T {
  const index = values.indexOf(current);
  return values[(index + 1) % values.length] ?? current;
}

/** The other length system, which is what tapping the measurements row selects. */
export function nextLengthSystem(current: UnitSystem): UnitSystem {
  return nextIn(UNIT_SYSTEM_VALUES, current);
}

/** The other temperature scale. */
export function nextTemperatureUnit(current: TemperatureUnit): TemperatureUnit {
  return nextIn(TEMPERATURE_UNIT_VALUES, current);
}

/**
 * Follows the gardener's two unit settings for as long as the app is mounted.
 *
 * The write is fire and forget on purpose. The state React holds is the answer the
 * gardener just gave, and device storage is a cache of it; a failed write costs
 * the choice on the next launch and must not cost the tap. When these become
 * account columns the write becomes the same shape against Supabase and the
 * failure gets a visible retry, because losing an account setting silently is a
 * different matter from losing a device one.
 *
 * @returns The settings, whether they have been read yet, and a setter for each.
 */
export function useUnitPreferences(): UnitPreferencesHandle {
  const [preferences, setPreferences] = useState<UnitPreferences>(deviceUnitPreferences);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let subscribed = true;

    void AsyncStorage.getItem(UNIT_PREFERENCES_KEY).then((stored) => {
      if (!subscribed) return;
      setPreferences(unitPreferencesFrom(stored));
      setReady(true);
    });

    return () => {
      subscribed = false;
    };
  }, []);

  const store = (next: UnitPreferences): void => {
    setPreferences(next);
    void AsyncStorage.setItem(UNIT_PREFERENCES_KEY, JSON.stringify(next));
  };

  return {
    preferences,
    ready,
    setLength: (value) => {
      store({ ...preferences, length: value });
    },
    setTemperature: (value) => {
      store({ ...preferences, temperature: value });
    },
  };
}
