CREATE SCHEMA rebuild;

REVOKE ALL ON SCHEMA rebuild FROM PUBLIC;
REVOKE ALL ON SCHEMA rebuild FROM anon, authenticated;
GRANT USAGE ON SCHEMA rebuild TO service_role;

CREATE TABLE rebuild.people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id text NOT NULL UNIQUE,
  time_amount numeric,
  time_period text,
  temperature_unit text,
  length_unit text,
  notifications_enabled boolean,
  lookup_name text,
  latitude double precision,
  longitude double precision,
  timezone text,
  country_code text,
  climate_cell_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE rebuild.climate_summaries (
  cell_key text PRIMARY KEY,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  frost_free boolean,
  last_frost_day_of_year integer,
  first_frost_day_of_year integer,
  growing_season_days integer,
  hemisphere text,
  computed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.spaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  setting text NOT NULL CHECK (setting IN ('outdoors', 'indoors', 'greenhouse')),
  outdoor_kind text,
  greenhouse_kind text,
  name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.containers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  space_id uuid NOT NULL REFERENCES rebuild.spaces (id),
  shape text NOT NULL,
  material text NOT NULL,
  name text,
  width numeric,
  height numeric,
  size_unit text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.plantings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  space_id uuid NOT NULL REFERENCES rebuild.spaces (id),
  container_id uuid NOT NULL REFERENCES rebuild.containers (id),
  plant_id text NOT NULL,
  catalogue_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.catalogue_publications (
  version text PRIMARY KEY,
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.catalogue_plants (
  version text NOT NULL REFERENCES rebuild.catalogue_publications (version),
  plant_id text NOT NULL,
  record jsonb NOT NULL,
  PRIMARY KEY (version, plant_id)
);

CREATE TABLE rebuild.journal_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  local_date date NOT NULL,
  weather_word text,
  temperature_c numeric,
  UNIQUE (person_id, local_date)
);

CREATE TABLE rebuild.journal_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id uuid NOT NULL REFERENCES rebuild.journal_days (id),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  plant_id text,
  catalogue_version text,
  wording text NOT NULL,
  action_name text,
  status text NOT NULL,
  shown_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.journal_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES rebuild.journal_tasks (id),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  outcome text NOT NULL,
  reason text,
  answered_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.journal_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id uuid NOT NULL REFERENCES rebuild.journal_days (id),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  body text NOT NULL,
  written_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rebuild.journal_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id uuid NOT NULL REFERENCES rebuild.journal_days (id),
  person_id uuid NOT NULL REFERENCES rebuild.people (id),
  storage_path text NOT NULL,
  taken_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX rebuild_spaces_person_id ON rebuild.spaces (person_id);
CREATE INDEX rebuild_containers_person_id ON rebuild.containers (person_id);
CREATE INDEX rebuild_containers_space_id ON rebuild.containers (space_id);
CREATE INDEX rebuild_plantings_person_id ON rebuild.plantings (person_id);
CREATE INDEX rebuild_plantings_space_id ON rebuild.plantings (space_id);
CREATE INDEX rebuild_plantings_container_id ON rebuild.plantings (container_id);
CREATE INDEX rebuild_journal_days_person_id ON rebuild.journal_days (person_id);
CREATE INDEX rebuild_journal_tasks_day_id ON rebuild.journal_tasks (day_id);
CREATE INDEX rebuild_journal_tasks_person_id ON rebuild.journal_tasks (person_id);
CREATE INDEX rebuild_journal_answers_task_id ON rebuild.journal_answers (task_id);
CREATE INDEX rebuild_journal_notes_day_id ON rebuild.journal_notes (day_id);
CREATE INDEX rebuild_journal_photos_day_id ON rebuild.journal_photos (day_id);

ALTER TABLE rebuild.people ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.climate_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.containers ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.plantings ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.catalogue_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.catalogue_plants ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.journal_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.journal_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.journal_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.journal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.journal_photos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA rebuild FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA rebuild TO service_role;

CREATE FUNCTION public.rebuild_ensure_person(p_clerk_user_id text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_clerk_user_id IS NULL OR p_clerk_user_id = '' THEN
    RAISE EXCEPTION 'rebuild_ensure_person needs a Clerk user id';
  END IF;
  INSERT INTO rebuild.people (clerk_user_id)
  VALUES (p_clerk_user_id)
  ON CONFLICT (clerk_user_id) DO UPDATE
    SET clerk_user_id = EXCLUDED.clerk_user_id
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.rebuild_read_garden(p_person_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_person rebuild.people%ROWTYPE;
BEGIN
  SELECT * INTO v_person FROM rebuild.people WHERE id = p_person_id AND deleted_at IS NULL;
  IF v_person.id IS NULL THEN
    RAISE EXCEPTION 'rebuild_read_garden found no person';
  END IF;
  RETURN jsonb_build_object(
    'person', jsonb_build_object(
      'id', v_person.id,
      'clerk_user_id', v_person.clerk_user_id,
      'time_amount', v_person.time_amount,
      'time_period', v_person.time_period,
      'temperature_unit', v_person.temperature_unit,
      'length_unit', v_person.length_unit,
      'notifications_enabled', v_person.notifications_enabled,
      'lookup_name', v_person.lookup_name,
      'latitude', v_person.latitude,
      'longitude', v_person.longitude,
      'timezone', v_person.timezone,
      'country_code', v_person.country_code,
      'climate_cell_key', v_person.climate_cell_key
    ),
    'spaces', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', space.id,
        'setting', space.setting,
        'outdoor_kind', space.outdoor_kind,
        'greenhouse_kind', space.greenhouse_kind,
        'name', space.name
      ) ORDER BY space.created_at)
      FROM rebuild.spaces AS space
      WHERE space.person_id = p_person_id
    ), '[]'::jsonb),
    'containers', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', container.id,
        'space_id', container.space_id,
        'shape', container.shape,
        'material', container.material,
        'name', container.name,
        'width', container.width,
        'height', container.height,
        'size_unit', container.size_unit
      ) ORDER BY container.created_at)
      FROM rebuild.containers AS container
      WHERE container.person_id = p_person_id
    ), '[]'::jsonb),
    'plantings', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', planting.id,
        'space_id', planting.space_id,
        'container_id', planting.container_id,
        'plant_id', planting.plant_id,
        'catalogue_version', planting.catalogue_version
      ) ORDER BY planting.created_at)
      FROM rebuild.plantings AS planting
      WHERE planting.person_id = p_person_id
    ), '[]'::jsonb)
  );
END;
$$;

CREATE FUNCTION public.rebuild_set_place(
  p_person_id uuid,
  p_lookup_name text,
  p_latitude double precision,
  p_longitude double precision,
  p_timezone text,
  p_country_code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  UPDATE rebuild.people
  SET
    lookup_name = p_lookup_name,
    latitude = p_latitude,
    longitude = p_longitude,
    timezone = p_timezone,
    country_code = p_country_code,
    climate_cell_key = NULL
  WHERE id = p_person_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rebuild_set_place found no person';
  END IF;
END;
$$;

CREATE FUNCTION public.rebuild_set_time(
  p_person_id uuid,
  p_amount numeric,
  p_period text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  UPDATE rebuild.people
  SET time_amount = p_amount, time_period = p_period
  WHERE id = p_person_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rebuild_set_time found no person';
  END IF;
END;
$$;

CREATE FUNCTION public.rebuild_create_space(
  p_person_id uuid,
  p_setting text,
  p_outdoor_kind text,
  p_greenhouse_kind text,
  p_name text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_count integer;
BEGIN
  SELECT count(*) INTO v_count FROM rebuild.spaces WHERE person_id = p_person_id;
  IF v_count >= 1 THEN
    RAISE EXCEPTION 'a free account holds one garden space';
  END IF;
  INSERT INTO rebuild.spaces (person_id, setting, outdoor_kind, greenhouse_kind, name)
  VALUES (p_person_id, p_setting, p_outdoor_kind, p_greenhouse_kind, p_name)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.rebuild_add_container(
  p_person_id uuid,
  p_space_id uuid,
  p_shape text,
  p_material text,
  p_name text,
  p_width numeric,
  p_height numeric,
  p_size_unit text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_space uuid;
BEGIN
  SELECT id INTO v_space
  FROM rebuild.spaces
  WHERE id = p_space_id AND person_id = p_person_id;
  IF v_space IS NULL THEN
    RAISE EXCEPTION 'rebuild_add_container found no space';
  END IF;
  INSERT INTO rebuild.containers (
    person_id, space_id, shape, material, name, width, height, size_unit
  )
  VALUES (
    p_person_id, p_space_id, p_shape, p_material, p_name, p_width, p_height, p_size_unit
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.rebuild_add_planting(
  p_person_id uuid,
  p_container_id uuid,
  p_plant_id text,
  p_catalogue_version text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_space uuid;
  v_count integer;
BEGIN
  SELECT space_id INTO v_space
  FROM rebuild.containers
  WHERE id = p_container_id AND person_id = p_person_id;
  IF v_space IS NULL THEN
    RAISE EXCEPTION 'rebuild_add_planting found no container';
  END IF;
  SELECT count(*) INTO v_count FROM rebuild.plantings WHERE person_id = p_person_id;
  IF v_count >= 10 THEN
    RAISE EXCEPTION 'a free account holds ten plants';
  END IF;
  INSERT INTO rebuild.plantings (
    person_id, space_id, container_id, plant_id, catalogue_version
  )
  VALUES (p_person_id, v_space, p_container_id, p_plant_id, p_catalogue_version)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.rebuild_read_journal_day(p_person_id uuid, p_local_date date)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_day rebuild.journal_days%ROWTYPE;
BEGIN
  SELECT * INTO v_day
  FROM rebuild.journal_days
  WHERE person_id = p_person_id AND local_date = p_local_date;
  IF v_day.id IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'id', v_day.id,
    'local_date', v_day.local_date,
    'weather_word', v_day.weather_word,
    'temperature_c', v_day.temperature_c,
    'tasks', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', task.id,
        'wording', task.wording,
        'action_name', task.action_name,
        'status', task.status,
        'plant_id', task.plant_id,
        'catalogue_version', task.catalogue_version
      ) ORDER BY task.shown_at)
      FROM rebuild.journal_tasks AS task
      WHERE task.day_id = v_day.id
    ), '[]'::jsonb)
  );
END;
$$;

CREATE FUNCTION public.rebuild_delete_person(p_person_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  DELETE FROM rebuild.journal_photos WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_notes WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_answers WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_tasks WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_days WHERE person_id = p_person_id;
  DELETE FROM rebuild.plantings WHERE person_id = p_person_id;
  DELETE FROM rebuild.containers WHERE person_id = p_person_id;
  DELETE FROM rebuild.spaces WHERE person_id = p_person_id;
  DELETE FROM rebuild.people WHERE id = p_person_id;
END;
$$;

REVOKE ALL ON FUNCTION public.rebuild_ensure_person(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_read_garden(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_set_place(uuid, text, double precision, double precision, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_set_time(uuid, numeric, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_create_space(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_add_container(uuid, uuid, text, text, text, numeric, numeric, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_add_planting(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_read_journal_day(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_delete_person(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rebuild_ensure_person(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_read_garden(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_set_place(uuid, text, double precision, double precision, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_set_time(uuid, numeric, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_create_space(uuid, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_add_container(uuid, uuid, text, text, text, numeric, numeric, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_add_planting(uuid, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_read_journal_day(uuid, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_delete_person(uuid) TO service_role;
