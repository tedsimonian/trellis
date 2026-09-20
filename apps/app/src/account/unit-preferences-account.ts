import type { UnitPreferences } from '@trellis/domain';

import { supabase } from '../backend/supabase';
import {
  accountUnitPreferencesFrom,
  unitWriteOutcomeFrom,
  UNIT_COLUMNS,
  type UnitWriteOutcome,
} from './unit-preferences';

// `profiles_own_read` in `0006_grants_and_rls.sql` is `id = current_profile_id()`, so a select over the whole table returns the caller's own row and nothing else.
export async function readUnitPreferences(): Promise<UnitPreferences | null> {
  const { data, error } = await supabase.from('profiles').select(UNIT_COLUMNS).maybeSingle();
  if (error !== null) throw new Error(error.message);
  return accountUnitPreferencesFrom(data);
}

// `set_unit_preferences` is `SECURITY DEFINER` and takes the profile from the session, because the signed-in role holds no write privilege on `profiles`.
export async function writeUnitPreferences(
  preferences: UnitPreferences,
): Promise<UnitWriteOutcome> {
  const reply = await supabase.rpc('set_unit_preferences', {
    p_length: preferences.length,
    p_temperature: preferences.temperature,
  });
  return unitWriteOutcomeFrom(reply);
}
