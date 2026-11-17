import { supabase } from '../backend/supabase';
import { REACH_COLUMNS, reachFrom, type Reach } from './reach';

/**
 * Reads the signed-in gardener's reach. The select names no profile, because row level security limits `profiles` and its embedded `notification_preferences` to the caller's own row.
 */
export async function readReach(): Promise<Reach> {
  const { data, error } = await supabase.from('profiles').select(REACH_COLUMNS).maybeSingle();
  if (error !== null) throw new Error(error.message);
  return reachFrom(data);
}

/**
 * Saves the signed-in gardener's reach through `set_notification_preferences`, a `SECURITY DEFINER` function that takes the profile from the session, because the signed-in role cannot write to `profiles` or `notification_preferences`.
 */
export async function writeReach(reach: Reach): Promise<void> {
  const { error } = await supabase.rpc('set_notification_preferences', {
    p_answers: reach.answers,
    p_hour: reach.hourLocal,
  });
  if (error !== null) throw new Error(error.message);
}
