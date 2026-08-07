-- Layer 1 of the immutability design, and the row level security that scopes a
-- garden space to the person who owns it.
--
-- Read the GRANT block before changing anything in it. The PostgreSQL GRANT
-- documentation states that a table-level privilege is unaffected by a
-- column-level revoke, so granting UPDATE on the table and then revoking it per
-- column does not work. The only correct shape is the one below: never grant
-- table-level UPDATE on tasks at all, and grant it on exactly two columns.

-- The engine's role.
GRANT USAGE ON SCHEMA public TO trellis_app;
GRANT SELECT, INSERT ON tasks TO trellis_app;
GRANT UPDATE (status, status_changed_at) ON tasks TO trellis_app;
GRANT SELECT, INSERT ON task_status_events TO trellis_app;
GRANT USAGE, SELECT ON SEQUENCE task_status_events_id_seq TO trellis_app;
GRANT SELECT, INSERT, UPDATE ON task_candidates TO trellis_app;
GRANT SELECT, INSERT ON diary_entries TO trellis_app;
GRANT SELECT, INSERT ON weather_snapshots, weather_observations TO trellis_app;
GRANT USAGE, SELECT ON SEQUENCE weather_observations_id_seq TO trellis_app;
GRANT SELECT ON
  profiles, locations, climate_cells, garden_spaces, greenhouse_profiles,
  greenhouse_readings, containers, crops, crop_stages, crop_greenhouse_targets,
  crop_problems, crop_sources, crop_conflicts, crop_revisions, plantings
TO trellis_app;

-- The signed-in mobile client.
--
-- It holds no UPDATE privilege anywhere. Its single write is a status change,
-- and that goes through set_task_status, which re-checks ownership by hand
-- because SECURITY DEFINER bypasses row level security.
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON
  profiles, locations, climate_cells, garden_spaces, greenhouse_profiles,
  greenhouse_readings, containers, crops, crop_stages, crop_greenhouse_targets,
  crop_problems, crop_sources, plantings, tasks, task_view, task_status_events,
  diary_entries
TO authenticated;
GRANT EXECUTE ON FUNCTION set_task_status(uuid, task_status, status_actor, status_reason, text, timestamptz) TO authenticated;

ALTER TABLE profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations           ENABLE ROW LEVEL SECURITY;
ALTER TABLE garden_spaces       ENABLE ROW LEVEL SECURITY;
ALTER TABLE greenhouse_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE greenhouse_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE containers          ENABLE ROW LEVEL SECURITY;
ALTER TABLE plantings           ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks               ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_status_events  ENABLE ROW LEVEL SECURITY;
ALTER TABLE diary_entries       ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_own_read ON profiles FOR SELECT USING (
  id = current_profile_id()
);

CREATE POLICY locations_owner_read ON locations FOR SELECT USING (
  profile_id = current_profile_id()
);

CREATE POLICY garden_spaces_owner_read ON garden_spaces FOR SELECT USING (
  profile_id = current_profile_id()
);

CREATE POLICY greenhouse_profiles_owner_read ON greenhouse_profiles FOR SELECT USING (
  garden_space_id IN (SELECT id FROM garden_spaces WHERE profile_id = current_profile_id())
);

CREATE POLICY greenhouse_readings_owner_read ON greenhouse_readings FOR SELECT USING (
  garden_space_id IN (SELECT id FROM garden_spaces WHERE profile_id = current_profile_id())
);

CREATE POLICY containers_owner_read ON containers FOR SELECT USING (
  garden_space_id IN (SELECT id FROM garden_spaces WHERE profile_id = current_profile_id())
);

CREATE POLICY plantings_owner_read ON plantings FOR SELECT USING (
  garden_space_id IN (SELECT id FROM garden_spaces WHERE profile_id = current_profile_id())
);

CREATE POLICY tasks_owner_read ON tasks FOR SELECT USING (
  garden_space_id IN (SELECT id FROM garden_spaces WHERE profile_id = current_profile_id())
);

CREATE POLICY task_status_events_owner_read ON task_status_events FOR SELECT USING (
  task_id IN (
    SELECT t.id FROM tasks t
      JOIN garden_spaces g ON g.id = t.garden_space_id
     WHERE g.profile_id = current_profile_id()
  )
);

CREATE POLICY diary_entries_owner_read ON diary_entries FOR SELECT USING (
  garden_space_id IN (SELECT id FROM garden_spaces WHERE profile_id = current_profile_id())
);

-- The engine reads across every profile, so it is exempt from the read
-- policies. It is exempt by an explicit policy rather than by BYPASSRLS on the
-- role, because BYPASSRLS is a property of the role everywhere it connects and
-- a policy is a property of this table.
CREATE POLICY tasks_engine_all ON tasks TO trellis_app USING (true) WITH CHECK (true);
CREATE POLICY task_status_events_engine_all ON task_status_events TO trellis_app USING (true) WITH CHECK (true);
CREATE POLICY plantings_engine_read ON plantings TO trellis_app USING (true);
CREATE POLICY garden_spaces_engine_read ON garden_spaces TO trellis_app USING (true);
CREATE POLICY containers_engine_read ON containers TO trellis_app USING (true);
CREATE POLICY greenhouse_profiles_engine_read ON greenhouse_profiles TO trellis_app USING (true);
CREATE POLICY greenhouse_readings_engine_read ON greenhouse_readings TO trellis_app USING (true);
CREATE POLICY diary_entries_engine_all ON diary_entries TO trellis_app USING (true) WITH CHECK (true);
CREATE POLICY locations_engine_read ON locations TO trellis_app USING (true);
CREATE POLICY profiles_engine_read ON profiles TO trellis_app USING (true);

-- Account deletion. The only routine that is ever allowed to lift the
-- append-only trigger, and it lifts it with SET LOCAL inside its own
-- transaction so the permission cannot outlive the statement.
CREATE FUNCTION purge_profile(p_profile uuid) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('trellis.allow_purge', 'on', true);
  DELETE FROM tasks WHERE garden_space_id IN (
    SELECT id FROM garden_spaces WHERE profile_id = p_profile
  );
  DELETE FROM profiles WHERE id = p_profile;
  PERFORM set_config('trellis.allow_purge', 'off', true);
END;
$$;

REVOKE ALL ON FUNCTION purge_profile(uuid) FROM PUBLIC;
