-- How much time a gardener's week holds, changed after setting up.
--
-- `profiles.weekly_time_budget` landed in `0012_purpose_time_budget_and_reach.sql`
-- and nothing has ever written it twice. `create_garden` sets it while a garden
-- is being made and `add_space` carries it forward, and neither is reachable
-- from a settings row, so the answer given at step 6 of setting up was the
-- answer a gardener had for good.
--
-- It is the one input in the product that changes how much work is released:
-- `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET` in `@trellis/domain` is the only place it
-- becomes a number and `rejectForVolume` is the only gate that reads it. So a
-- gardener whose week changed had no way to tell the product, and the product
-- went on planning against a week they no longer had.
--
-- `component-surfaces.html` draws the row that changes it, third under
-- `Your garden`, and the screen behind it. This is the write path that row
-- needed.
--
-- ---------------------------------------------------------------------------
-- Why a function rather than a grant.
-- ---------------------------------------------------------------------------
--
-- `authenticated` holds `SELECT` under row level security and no `INSERT`,
-- `UPDATE` or `DELETE` on any table, which `0006_grants_and_rls.sql` states as
-- the rule rather than as a configuration. Every client write is a
-- `SECURITY DEFINER` function that takes the profile from the session and
-- re-checks ownership by hand, because `SECURITY DEFINER` bypasses row level
-- security and a policy is therefore no longer the thing standing between one
-- gardener and another's row.
--
-- This is the same shape `set_digest_preference` is, down to the pinned
-- `search_path` and the two exceptions: no caller means nobody is signed in, and
-- no row updated means the session names a profile that is not there. Neither is
-- a state the app can reach, and both are worth failing loudly rather than
-- returning quietly, because a write that silently did nothing is a settings row
-- that goes back to its old answer on the next launch with no reason given.
--
-- The band is typed rather than checked: `weekly_time_budget` is a Postgres type
-- from `0001_enums.sql`, so a value outside the catalogue is refused by the
-- type system before this body runs.

CREATE FUNCTION set_time_budget(p_budget weekly_time_budget) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_time_budget needs a signed-in caller';
  END IF;
  IF p_budget IS NULL THEN
    RAISE EXCEPTION 'a weekly time budget is a band and never nothing';
  END IF;

  UPDATE profiles
  SET weekly_time_budget = p_budget
  WHERE id = v_caller;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no profile for the current caller';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_time_budget(weekly_time_budget) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_time_budget(weekly_time_budget) TO authenticated;
