ALTER TABLE rebuild.people
  ADD CONSTRAINT people_time_period_is_known
    CHECK (time_period IN ('day', 'week', 'once_a_week')),
  ADD COLUMN time_unit text CHECK (time_unit IN ('minute', 'hour')),
  ADD COLUMN admin1 text,
  ADD COLUMN location_source text CHECK (location_source IN ('gps', 'manual')),
  ADD COLUMN already_growing boolean,
  ADD COLUMN garden_description text;

ALTER TABLE rebuild.containers
  ADD COLUMN place text CHECK (place IN ('raised_bed', 'pallet_bed', 'in_the_ground'));

ALTER TABLE rebuild.plantings
  ADD COLUMN IF NOT EXISTS started_as text,
  ADD COLUMN IF NOT EXISTS started_as_note text;

ALTER TABLE rebuild.plantings
  DROP CONSTRAINT IF EXISTS plantings_started_as_check,
  ADD CONSTRAINT plantings_started_as_check
    CHECK (started_as IN ('seed', 'young_plant', 'other')),
  ADD CONSTRAINT plantings_started_as_note_check
    CHECK (
      started_as_note IS NULL
      OR (started_as IS NOT DISTINCT FROM 'other' AND char_length(started_as_note) <= 200)
    );

ALTER TABLE rebuild.journal_notes
  ADD COLUMN answer_id uuid REFERENCES rebuild.journal_answers (id) ON DELETE CASCADE;

CREATE INDEX rebuild_journal_notes_answer_id ON rebuild.journal_notes (answer_id);

UPDATE rebuild.journal_notes AS note
SET answer_id = answer.id
FROM rebuild.journal_answers AS answer
JOIN rebuild.journal_tasks AS task ON task.id = answer.task_id
WHERE task.day_id = note.day_id
  AND answer.person_id = note.person_id
  AND answer.answered_at = note.written_at;

CREATE OR REPLACE FUNCTION public.rebuild_read_garden(p_person_id uuid)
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
      'auth_user_id', v_person.auth_user_id,
      'trellis_role', v_person.trellis_role,
      'time_amount', v_person.time_amount,
      'time_unit', v_person.time_unit,
      'time_period', v_person.time_period,
      'already_growing', v_person.already_growing,
      'garden_description', v_person.garden_description,
      'temperature_unit', v_person.temperature_unit,
      'length_unit', v_person.length_unit,
      'notifications_enabled', v_person.notifications_enabled,
      'lookup_name', v_person.lookup_name,
      'latitude', v_person.latitude,
      'longitude', v_person.longitude,
      'timezone', v_person.timezone,
      'country_code', v_person.country_code,
      'admin1', v_person.admin1,
      'location_source', v_person.location_source,
      'climate_cell_key', v_person.climate_cell_key
    ),
    'add_ons', rebuild.add_ons_json(p_person_id),
    'spaces', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', space.id,
        'setting', space.setting,
        'outdoor_kind', space.outdoor_kind,
        'greenhouse_kind', space.greenhouse_kind,
        'name', space.name
      ) ORDER BY space.created_at, space.id)
      FROM rebuild.spaces AS space
      WHERE space.person_id = p_person_id
    ), '[]'::jsonb),
    'containers', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', container.id,
        'space_id', container.space_id,
        'shape', container.shape,
        'material', container.material,
        'place', container.place,
        'name', container.name,
        'width', container.width,
        'height', container.height,
        'size_unit', container.size_unit
      ) ORDER BY container.created_at, container.id)
      FROM rebuild.containers AS container
      WHERE container.person_id = p_person_id
    ), '[]'::jsonb),
    'plantings', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', planting.id,
        'space_id', planting.space_id,
        'container_id', planting.container_id,
        'plant_id', planting.plant_id,
        'catalogue_version', planting.catalogue_version,
        'started_as', planting.started_as,
        'started_as_note', planting.started_as_note
      ) ORDER BY planting.created_at, planting.id)
      FROM rebuild.plantings AS planting
      WHERE planting.person_id = p_person_id
    ), '[]'::jsonb)
  );
END;
$$;

DROP FUNCTION public.rebuild_set_place(uuid, text, double precision, double precision, text, text);
DROP FUNCTION public.rebuild_set_time(uuid, numeric, text);
DROP FUNCTION public.rebuild_create_space(uuid, text, text, text, text);
DROP FUNCTION public.rebuild_add_container(uuid, uuid, text, text, text, numeric, numeric, text);
DROP FUNCTION public.rebuild_add_planting(uuid, uuid, text, text);

CREATE FUNCTION rebuild.lock_person(p_person_id uuid)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_role text;
BEGIN
  SELECT trellis_role INTO v_role
  FROM rebuild.people
  WHERE id = p_person_id AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this account holds no person';
  END IF;
  RETURN v_role;
END;
$$;

CREATE FUNCTION public.rebuild_set_place(
  p_person_id uuid,
  p_lookup_name text,
  p_latitude double precision,
  p_longitude double precision,
  p_timezone text,
  p_country_code text,
  p_admin1 text DEFAULT NULL,
  p_location_source text DEFAULT NULL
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
    admin1 = p_admin1,
    location_source = p_location_source,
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
  p_period text,
  p_unit text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  UPDATE rebuild.people
  SET time_amount = p_amount, time_unit = p_unit, time_period = p_period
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
  p_name text,
  p_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_role text;
  v_owner uuid;
  v_limit integer;
  v_id uuid := COALESCE(p_id, gen_random_uuid());
BEGIN
  v_role := rebuild.lock_person(p_person_id);
  SELECT person_id INTO v_owner FROM rebuild.spaces WHERE id = v_id;
  IF v_owner = p_person_id THEN
    RETURN v_id;
  END IF;
  IF v_owner IS NOT NULL THEN
    RAISE EXCEPTION 'that garden space id is already used';
  END IF;
  IF v_role IS DISTINCT FROM 'friends_and_family' THEN
    SELECT spaces_limit INTO v_limit FROM rebuild.add_ons WHERE person_id = p_person_id;
    IF (SELECT count(*) FROM rebuild.spaces WHERE person_id = p_person_id) >= COALESCE(v_limit, 1) THEN
      RAISE EXCEPTION 'this account holds no more garden spaces';
    END IF;
  END IF;
  INSERT INTO rebuild.spaces (id, person_id, setting, outdoor_kind, greenhouse_kind, name, created_at)
  VALUES (v_id, p_person_id, p_setting, p_outdoor_kind, p_greenhouse_kind, p_name, clock_timestamp());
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
  p_size_unit text,
  p_id uuid DEFAULT NULL,
  p_place text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_owner uuid;
  v_id uuid := COALESCE(p_id, gen_random_uuid());
BEGIN
  PERFORM rebuild.lock_person(p_person_id);
  SELECT person_id INTO v_owner FROM rebuild.containers WHERE id = v_id;
  IF v_owner = p_person_id THEN
    RETURN v_id;
  END IF;
  IF v_owner IS NOT NULL THEN
    RAISE EXCEPTION 'that container id is already used';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM rebuild.spaces WHERE id = p_space_id AND person_id = p_person_id
  ) THEN
    RAISE EXCEPTION 'rebuild_add_container found no space';
  END IF;
  INSERT INTO rebuild.containers (
    id, person_id, space_id, shape, material, place, name, width, height, size_unit, created_at
  )
  VALUES (
    v_id, p_person_id, p_space_id, p_shape, p_material, p_place, p_name, p_width, p_height,
    p_size_unit, clock_timestamp()
  );
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.rebuild_add_planting(
  p_person_id uuid,
  p_container_id uuid,
  p_plant_id text,
  p_catalogue_version text,
  p_id uuid DEFAULT NULL,
  p_started_as text DEFAULT NULL,
  p_started_as_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_role text;
  v_owner uuid;
  v_space uuid;
  v_limit integer;
  v_id uuid := COALESCE(p_id, gen_random_uuid());
BEGIN
  v_role := rebuild.lock_person(p_person_id);
  SELECT person_id INTO v_owner FROM rebuild.plantings WHERE id = v_id;
  IF v_owner = p_person_id THEN
    RETURN v_id;
  END IF;
  IF v_owner IS NOT NULL THEN
    RAISE EXCEPTION 'that planting id is already used';
  END IF;
  SELECT space_id INTO v_space
  FROM rebuild.containers
  WHERE id = p_container_id AND person_id = p_person_id;
  IF v_space IS NULL THEN
    RAISE EXCEPTION 'rebuild_add_planting found no container';
  END IF;
  IF v_role IS DISTINCT FROM 'friends_and_family' THEN
    SELECT plants_limit INTO v_limit FROM rebuild.add_ons WHERE person_id = p_person_id;
    IF (SELECT count(*) FROM rebuild.plantings WHERE person_id = p_person_id) >= COALESCE(v_limit, 10) THEN
      RAISE EXCEPTION 'this account holds no more plants';
    END IF;
  END IF;
  INSERT INTO rebuild.plantings (
    id, person_id, space_id, container_id, plant_id, catalogue_version, started_as,
    started_as_note, created_at
  )
  VALUES (
    v_id, p_person_id, v_space, p_container_id, p_plant_id, p_catalogue_version, p_started_as,
    p_started_as_note, clock_timestamp()
  );
  RETURN v_id;
END;
$$;

CREATE FUNCTION rebuild.save_garden_space(p_person_id uuid, p_space jsonb, p_catalogue_version text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_space uuid;
  v_container uuid;
  v_holder jsonb;
  v_plant jsonb;
BEGIN
  v_space := public.rebuild_create_space(
    p_person_id,
    p_space ->> 'setting',
    p_space ->> 'outdoor_kind',
    p_space ->> 'greenhouse_kind',
    p_space ->> 'name',
    (p_space ->> 'id')::uuid
  );
  FOR v_holder IN SELECT value FROM jsonb_array_elements(p_space -> 'containers') LOOP
    v_container := public.rebuild_add_container(
      p_person_id,
      v_space,
      v_holder ->> 'shape',
      v_holder ->> 'material',
      v_holder ->> 'name',
      (v_holder ->> 'width')::numeric,
      (v_holder ->> 'height')::numeric,
      v_holder ->> 'size_unit',
      (v_holder ->> 'id')::uuid,
      v_holder ->> 'place'
    );
    FOR v_plant IN SELECT value FROM jsonb_array_elements(v_holder -> 'plantings') LOOP
      PERFORM public.rebuild_add_planting(
        p_person_id,
        v_container,
        v_plant ->> 'plant_id',
        p_catalogue_version,
        (v_plant ->> 'id')::uuid,
        v_plant ->> 'started_as',
        v_plant ->> 'started_as_note'
      );
    END LOOP;
  END LOOP;
END;
$$;

CREATE FUNCTION public.rebuild_save_garden(
  p_person_id uuid,
  p_garden jsonb,
  p_catalogue_version text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_place jsonb := p_garden -> 'place';
  v_time jsonb := p_garden -> 'time';
  v_space jsonb;
BEGIN
  PERFORM rebuild.lock_person(p_person_id);
  IF EXISTS (SELECT 1 FROM rebuild.spaces WHERE person_id = p_person_id) THEN
    RETURN false;
  END IF;
  PERFORM public.rebuild_set_place(
    p_person_id,
    v_place ->> 'lookup_name',
    (v_place ->> 'latitude')::double precision,
    (v_place ->> 'longitude')::double precision,
    v_place ->> 'timezone',
    v_place ->> 'country_code',
    v_place ->> 'admin1',
    v_place ->> 'location_source'
  );
  PERFORM public.rebuild_set_time(
    p_person_id, (v_time ->> 'amount')::numeric, v_time ->> 'period', v_time ->> 'unit'
  );
  UPDATE rebuild.people
  SET
    already_growing = (p_garden ->> 'already_growing')::boolean,
    garden_description = p_garden ->> 'garden_description'
  WHERE id = p_person_id;
  FOR v_space IN SELECT value FROM jsonb_array_elements(p_garden -> 'spaces') LOOP
    PERFORM rebuild.save_garden_space(p_person_id, v_space, p_catalogue_version);
  END LOOP;
  RETURN true;
END;
$$;

CREATE FUNCTION public.rebuild_remove_planting(p_person_id uuid, p_planting_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  PERFORM rebuild.lock_person(p_person_id);
  DELETE FROM rebuild.plantings WHERE id = p_planting_id AND person_id = p_person_id;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.rebuild_delete_garden(p_person_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  PERFORM rebuild.lock_person(p_person_id);
  DELETE FROM rebuild.journal_photos WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_notes WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_answers WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_tasks WHERE person_id = p_person_id;
  DELETE FROM rebuild.journal_days WHERE person_id = p_person_id;
  DELETE FROM rebuild.plantings WHERE person_id = p_person_id;
  DELETE FROM rebuild.containers WHERE person_id = p_person_id;
  DELETE FROM rebuild.spaces WHERE person_id = p_person_id;
  UPDATE rebuild.people
  SET
    lookup_name = NULL,
    latitude = NULL,
    longitude = NULL,
    timezone = NULL,
    country_code = NULL,
    admin1 = NULL,
    location_source = NULL,
    climate_cell_key = NULL,
    time_amount = NULL,
    time_unit = NULL,
    time_period = NULL,
    already_growing = NULL,
    garden_description = NULL
  WHERE id = p_person_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_record_journal_answer(
  p_person_id uuid,
  p_task_id uuid,
  p_outcome text,
  p_reason text,
  p_note text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_task rebuild.journal_tasks%ROWTYPE;
  v_answer_id uuid;
  v_status text;
BEGIN
  IF p_outcome IS NULL OR p_outcome NOT IN ('done', 'declined', 'not-today', 'not-yet') THEN
    RAISE EXCEPTION 'rebuild_record_journal_answer needs a known outcome';
  END IF;
  SELECT * INTO v_task
  FROM rebuild.journal_tasks
  WHERE id = p_task_id AND person_id = p_person_id;
  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'rebuild_record_journal_answer found no task';
  END IF;
  SELECT id INTO v_answer_id
  FROM rebuild.journal_answers
  WHERE task_id = p_task_id AND person_id = p_person_id
  ORDER BY answered_at DESC
  LIMIT 1;
  IF v_answer_id IS NOT NULL THEN
    RETURN jsonb_build_object('id', v_answer_id, 'already_recorded', true);
  END IF;
  INSERT INTO rebuild.journal_answers (task_id, person_id, outcome, reason)
  VALUES (p_task_id, p_person_id, p_outcome, p_reason)
  RETURNING id INTO v_answer_id;
  v_status := CASE WHEN p_outcome = 'done' THEN 'completed' ELSE 'cancelled' END;
  UPDATE rebuild.journal_tasks SET status = v_status WHERE id = p_task_id;
  IF p_note IS NOT NULL AND p_note <> '' THEN
    INSERT INTO rebuild.journal_notes (day_id, person_id, answer_id, body)
    VALUES (v_task.day_id, p_person_id, v_answer_id, p_note);
  END IF;
  RETURN jsonb_build_object('id', v_answer_id, 'already_recorded', false);
END;
$$;

CREATE FUNCTION rebuild.answered_day_json(p_day rebuild.journal_days)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  SELECT jsonb_build_object(
    'id', p_day.id,
    'local_date', p_day.local_date,
    'weather_word', p_day.weather_word,
    'temperature_c', p_day.temperature_c,
    'answers', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'task_id', task.id,
        'wording', task.wording,
        'action_name', task.action_name,
        'plant_id', task.plant_id,
        'outcome', latest.outcome,
        'reason', latest.reason,
        'note', latest.note,
        'answered_at', latest.answered_at
      ) ORDER BY latest.answered_at, task.id)
      FROM rebuild.journal_tasks AS task
      CROSS JOIN LATERAL (
        SELECT answer.outcome, answer.reason, answer.answered_at, note.body AS note
        FROM rebuild.journal_answers AS answer
        LEFT JOIN rebuild.journal_notes AS note ON note.answer_id = answer.id
        WHERE answer.task_id = task.id
        ORDER BY answer.answered_at DESC
        LIMIT 1
      ) AS latest
      WHERE task.day_id = p_day.id
    ), '[]'::jsonb)
  );
$$;

CREATE FUNCTION public.rebuild_read_answered_days(
  p_person_id uuid,
  p_before date,
  p_limit integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(rebuild.answered_day_json(answered.day) ORDER BY (answered.day).local_date DESC)
    FROM (
      SELECT day
      FROM rebuild.journal_days AS day
      WHERE day.person_id = p_person_id
        AND (p_before IS NULL OR day.local_date < p_before)
        AND EXISTS (
          SELECT 1
          FROM rebuild.journal_tasks AS task
          JOIN rebuild.journal_answers AS answer ON answer.task_id = task.id
          WHERE task.day_id = day.id
        )
      ORDER BY day.local_date DESC
      LIMIT p_limit
    ) AS answered
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION rebuild.lock_person(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION rebuild.save_garden_space(uuid, jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION rebuild.answered_day_json(rebuild.journal_days) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_set_place(uuid, text, double precision, double precision, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_set_time(uuid, numeric, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_create_space(uuid, text, text, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_add_container(uuid, uuid, text, text, text, numeric, numeric, text, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_add_planting(uuid, uuid, text, text, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_save_garden(uuid, jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_remove_planting(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_delete_garden(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_read_answered_days(uuid, date, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION rebuild.lock_person(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION rebuild.save_garden_space(uuid, jsonb, text) TO service_role;
GRANT EXECUTE ON FUNCTION rebuild.answered_day_json(rebuild.journal_days) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_set_place(uuid, text, double precision, double precision, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_set_time(uuid, numeric, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_create_space(uuid, text, text, text, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_add_container(uuid, uuid, text, text, text, numeric, numeric, text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_add_planting(uuid, uuid, text, text, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_save_garden(uuid, jsonb, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_remove_planting(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_delete_garden(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_read_answered_days(uuid, date, integer) TO service_role;
