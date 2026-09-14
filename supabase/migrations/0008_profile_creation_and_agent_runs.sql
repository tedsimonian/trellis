-- Two things nothing in the schema could do before this file.
--
--   1. A signed-in gardener could not get a profile row. Signing in creates an
--      auth user and nothing else, and every table in the product keys on
--      profiles(id), so an account was an account with no garden behind it.
--   2. The engine could not record a model call. agent_runs was created in
--      0005 and then never granted to anything, so the one table the whole
--      cost model reads from was unwritable.
--
-- Both are additive. Nothing that landed is edited.

-- ---------------------------------------------------------------------------
-- 1. The profile row.
-- ---------------------------------------------------------------------------

-- The trap this closes.
--
-- profiles.id carried DEFAULT gen_random_uuid(), while current_profile_id()
-- returns auth.uid() and every policy in 0006 compares against it. So an
-- INSERT that omitted the id succeeded, looked correct, and produced a profile
-- that no policy would ever match: the gardener's own row, invisible to the
-- gardener. Nothing would have raised. The row would simply have gone quiet.
--
-- The constraint makes the invariant the schema's business rather than the
-- caller's. Dropping the default is the other half: with the constraint in
-- place a defaulted id can only ever fail, so a default that invites the
-- mistake is worse than no default at all. Together they mean the id comes
-- from auth or the insert does not happen.
ALTER TABLE profiles ALTER COLUMN id DROP DEFAULT;
ALTER TABLE profiles ADD CONSTRAINT profile_id_is_the_auth_user CHECK (id = auth_user_id);

-- The single write path for a profile, and the reason it is a function the app
-- calls rather than a trigger on auth.users.
--
-- A trigger cannot be skipped by a client that forgets, which is the strongest
-- argument for one and it is a real argument. Three things outweigh it here.
--
--   Portability. 0002 states that current_profile_id() is the one
--   Supabase-specific expression in the whole schema, wrapped so it appears
--   exactly once. A trigger on auth.users is a second and far deeper coupling:
--   it depends on GoTrue owning that table and on the shape of its
--   raw_app_meta_data. It also cannot be applied to a plain PostgreSQL at all,
--   so the in-process schema check could not run the real migration, and a probe
--   run against an invented auth.users would prove nothing about the one in
--   production.
--
--   Honesty about the time zone. profiles.timezone is NOT NULL and has no
--   default. The phone knows its IANA zone; auth.users does not carry it. A
--   trigger would have to substitute a constant for a value that exists in the
--   data, which is the one thing this product never does. The same goes for
--   the locale.
--
--   The failure modes are not symmetrical. A client that never calls this ends
--   up with no profile and therefore no rows anywhere, which is visible on the
--   first screen and fixed by the next sign-in. A trigger that guessed the zone
--   would produce a profile that looks right and schedules a gardener's frost
--   dates against the wrong day.
--
-- The id trap is closed in SQL either way: the function ignores anything the
-- caller might say about identity and writes auth.uid() itself, so a client
-- cannot get the keying wrong. It only gets to decide whether the call happens.
--
-- SECURITY DEFINER for the same reason set_task_status is: the signed-in role
-- holds no INSERT privilege anywhere in this schema and does not gain one here.
-- search_path is pinned for the same reason it is pinned there.
--
-- "ensure", not "upsert". A second sign-in must not overwrite a time zone or a
-- locale the gardener has since corrected, so an existing row is left exactly
-- as it is.
CREATE FUNCTION ensure_profile(
  p_timezone text,
  p_locale   text,
  p_provider auth_provider
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'ensure_profile needs a signed-in caller';
  END IF;
  IF coalesce(btrim(p_timezone), '') = '' THEN
    RAISE EXCEPTION 'a profile needs the time zone the gardener is gardening in';
  END IF;
  IF coalesce(btrim(p_locale), '') = '' THEN
    RAISE EXCEPTION 'a profile needs a locale';
  END IF;

  -- The conflict target is the primary key and not the auth_user_id unique
  -- constraint, on purpose. The two are the same value for every row this
  -- function writes, so the primary key catches every honest repeat. A row
  -- that matched on auth_user_id but not on id would be one of the invisible
  -- rows the constraint above now forbids, and it should raise rather than be
  -- swallowed by a DO NOTHING.
  INSERT INTO profiles (id, auth_user_id, timezone, locale, first_auth_provider)
  VALUES (v_caller, v_caller, btrim(p_timezone), btrim(p_locale), p_provider)
  ON CONFLICT (id) DO NOTHING;

  RETURN v_caller;
END;
$$;

REVOKE ALL ON FUNCTION ensure_profile(text, text, auth_provider) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ensure_profile(text, text, auth_provider) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. agent_runs: the grant and the policy 0006 never wrote.
-- ---------------------------------------------------------------------------

-- The message is the table's name rather than one table's name.
--
-- append_only() was written in 0005 for task_status_events and said so in its
-- exception text. It is a general trigger and this file is the second table to
-- use it, so a hard-coded name would now be wrong half the time. Replaced
-- rather than duplicated, because two copies of an immutability rule is how
-- one of them drifts.
CREATE OR REPLACE FUNCTION append_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF coalesce(current_setting('trellis.allow_purge', true), 'off') = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;

-- An agent_run is a completed model call, written once from the provider's own
-- usage block. It is never amended, which is what makes a cost total a fact
-- rather than a running guess, and it is why the engine inserts the finished
-- row instead of opening one at the start and closing it later. A call that
-- ran without a review records that in degraded_reason; a call that never
-- returned records nothing, because nothing was spent that the provider told
-- us about.
--
-- The purge hatch still works: deleting a profile sets agent_runs.profile_id to
-- null, which is an UPDATE, and purge_profile is the one routine that turns
-- trellis.allow_purge on.
CREATE TRIGGER agent_runs_append_only_trg
  BEFORE UPDATE OR DELETE ON agent_runs
  FOR EACH ROW EXECUTE FUNCTION append_only();

-- The privilege model is the one the neighbouring tables already use.
-- The engine writes and reads across every profile. The phone reads its own
-- rows and holds no write privilege of any kind, here as everywhere else.
GRANT SELECT, INSERT ON agent_runs TO trellis_app;
GRANT SELECT ON agent_runs TO authenticated;

ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY agent_runs_own_read ON agent_runs FOR SELECT USING (
  profile_id = current_profile_id()
);

-- Exempt by an explicit policy rather than by BYPASSRLS on the role, for the
-- reason 0006 gives: BYPASSRLS is a property of the role everywhere it
-- connects and a policy is a property of this table.
CREATE POLICY agent_runs_engine_all ON agent_runs TO trellis_app USING (true) WITH CHECK (true);

-- Both reads that exist are per profile and recent-first: the row level
-- security policy above, and the rolling spend window the cost ceiling reads.
CREATE INDEX agent_runs_profile_idx ON agent_runs (profile_id, started_at DESC);
