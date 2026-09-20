import { supabase } from '../backend/supabase';
import { REACH_COLUMNS, reachFrom, type Reach } from './reach';

// Row level security limits an unfiltered select on `profiles` and its embedded `notification_preferences` to the caller's own row.
export async function readReach(): Promise<Reach> {
  const { data, error } = await supabase.from('profiles').select(REACH_COLUMNS).maybeSingle();
  if (error !== null) throw new Error(error.message);
  return reachFrom(data);
}

// The signed-in role holds no write privilege on `profiles` or `notification_preferences`, so the write goes through this `SECURITY DEFINER` function, which takes the profile from the session.
export async function writeReach(reach: Reach): Promise<void> {
  const { error } = await supabase.rpc('set_notification_preferences', {
    p_answers: reach.answers,
    p_hour: reach.hourLocal,
  });
  if (error !== null) throw new Error(error.message);
}
