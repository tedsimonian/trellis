import type { UnitPreferences } from '@trellis/domain';

import { supabase } from '../backend/supabase';
import {
  accountUnitPreferencesFrom,
  unitWriteOutcomeFrom,
  UNIT_COLUMNS,
  type UnitWriteOutcome,
} from './unit-preferences';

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
