ALTER TABLE rebuild.plantings
  ADD COLUMN IF NOT EXISTS started_as text;

ALTER TABLE rebuild.plantings
  DROP CONSTRAINT IF EXISTS plantings_started_as_check,
  ADD CONSTRAINT plantings_started_as_check
    CHECK (started_as IN ('seed', 'young_plant', 'other'));

CREATE TABLE rebuild.cold_nights (
  cell_key text NOT NULL,
  evening date NOT NULL,
  low_c numeric NOT NULL,
  PRIMARY KEY (cell_key, evening)
);

ALTER TABLE rebuild.cold_nights ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE rebuild.cold_nights FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE rebuild.cold_nights TO service_role;

ALTER TABLE rebuild.journal_days
  ADD COLUMN checked_at timestamptz,
  ADD COLUMN checked_place text;

ALTER TABLE rebuild.journal_tasks
  ADD COLUMN job_key text,
  ADD COLUMN asking integer NOT NULL DEFAULT 1 CHECK (asking > 0),
  ADD COLUMN position integer,
  ADD COLUMN card_body text,
  ADD COLUMN instructions text,
  ADD COLUMN success_criterion text,
  ADD COLUMN candidate jsonb,
  ADD COLUMN withdrawn_at timestamptz,
  ADD COLUMN withdrawn_reason text,
  ADD CONSTRAINT journal_tasks_job_has_its_candidate
    CHECK ((job_key IS NULL) = (candidate IS NULL)),
  ADD CONSTRAINT journal_tasks_withdrawn_with_a_reason
    CHECK ((withdrawn_at IS NULL) = (withdrawn_reason IS NULL)),
  ADD CONSTRAINT journal_tasks_one_row_for_each_asking
    UNIQUE (day_id, job_key, asking);

CREATE INDEX rebuild_journal_tasks_person_job ON rebuild.journal_tasks (person_id, job_key);

CREATE FUNCTION public.rebuild_list_journal_gardens()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'person_id', person.id,
      'timezone', person.timezone,
      'latitude', person.latitude,
      'longitude', person.longitude,
      'page_date', page.local_date,
      'checked_at', page.checked_at,
      'checked_place', page.checked_place,
      'changed_at', GREATEST(planted.changed_at, answered.changed_at)
    ) ORDER BY person.id)
    FROM rebuild.people AS person
    JOIN LATERAL (
      SELECT max(planting.created_at) AS changed_at
      FROM rebuild.plantings AS planting
      WHERE planting.person_id = person.id
    ) AS planted ON planted.changed_at IS NOT NULL
    LEFT JOIN LATERAL (
      SELECT max(answer.answered_at) AS changed_at
      FROM rebuild.journal_answers AS answer
      WHERE answer.person_id = person.id
    ) AS answered ON true
    LEFT JOIN LATERAL (
      SELECT day.local_date, day.checked_at, day.checked_place
      FROM rebuild.journal_days AS day
      WHERE day.person_id = person.id
      ORDER BY day.local_date DESC
      LIMIT 1
    ) AS page ON true
    WHERE person.deleted_at IS NULL
      AND person.timezone IS NOT NULL
      AND person.latitude IS NOT NULL
      AND person.longitude IS NOT NULL
      AND person.country_code IS NOT NULL
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.rebuild_read_journal_garden(
  p_person_id uuid,
  p_unanswered_since date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_person rebuild.people%ROWTYPE;
BEGIN
  SELECT * INTO v_person
  FROM rebuild.people
  WHERE id = p_person_id AND deleted_at IS NULL;
  IF v_person.id IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'person_id', v_person.id,
    'place_name', v_person.lookup_name,
    'latitude', v_person.latitude,
    'longitude', v_person.longitude,
    'timezone', v_person.timezone,
    'country_code', v_person.country_code,
    'length_unit', v_person.length_unit,
    'temperature_unit', v_person.temperature_unit,
    'spaces', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', space.id,
        'name', space.name,
        'setting', space.setting
      ) ORDER BY space.created_at, space.id)
      FROM rebuild.spaces AS space
      WHERE space.person_id = p_person_id
    ), '[]'::jsonb),
    'containers', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', container.id,
        'space_id', container.space_id,
        'name', container.name,
        'shape', container.shape,
        'material', container.material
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
        'added_on', (planting.created_at AT TIME ZONE COALESCE(v_person.timezone, 'UTC'))::date
      ) ORDER BY planting.created_at, planting.id)
      FROM rebuild.plantings AS planting
      WHERE planting.person_id = p_person_id
    ), '[]'::jsonb),
    'tasks', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'local_date', day.local_date,
        'job_key', task.job_key,
        'asking', task.asking,
        'candidate', task.candidate,
        'withdrawn_reason', task.withdrawn_reason,
        'outcome', answer.outcome
      ) ORDER BY day.local_date, task.position, task.id)
      FROM rebuild.journal_tasks AS task
      JOIN rebuild.journal_days AS day ON day.id = task.day_id
      LEFT JOIN LATERAL (
        SELECT given.outcome
        FROM rebuild.journal_answers AS given
        WHERE given.task_id = task.id
        ORDER BY given.answered_at DESC, given.id DESC
        LIMIT 1
      ) AS answer ON true
      WHERE task.person_id = p_person_id
        AND task.job_key IS NOT NULL
        AND (
          answer.outcome IS NOT NULL
          OR day.local_date >= p_unanswered_since
          OR task.candidate ->> 'family' = 'frost.protect'
        )
    ), '[]'::jsonb)
  );
END;
$$;

CREATE FUNCTION public.rebuild_write_journal_page(
  p_person_id uuid,
  p_local_date date,
  p_page jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_day_id uuid;
BEGIN
  PERFORM 1 FROM rebuild.people WHERE id = p_person_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rebuild_write_journal_page found no person';
  END IF;

  INSERT INTO rebuild.journal_days AS day (
    person_id, local_date, weather_word, temperature_c, checked_at, checked_place
  )
  VALUES (
    p_person_id,
    p_local_date,
    p_page ->> 'weather_word',
    (p_page ->> 'temperature_c')::numeric,
    (p_page ->> 'checked_at')::timestamptz,
    p_page ->> 'checked_place'
  )
  ON CONFLICT (person_id, local_date) DO UPDATE SET
    weather_word = COALESCE(EXCLUDED.weather_word, day.weather_word),
    temperature_c = COALESCE(EXCLUDED.temperature_c, day.temperature_c),
    checked_at = EXCLUDED.checked_at,
    checked_place = EXCLUDED.checked_place
  RETURNING day.id INTO v_day_id;

  INSERT INTO rebuild.journal_tasks AS task (
    day_id, person_id, plant_id, catalogue_version, wording, action_name, status,
    job_key, asking, position, card_body, instructions, success_criterion, candidate,
    withdrawn_at, withdrawn_reason
  )
  SELECT
    v_day_id,
    p_person_id,
    planned.job ->> 'plant_id',
    planned.job ->> 'catalogue_version',
    planned.job ->> 'wording',
    planned.job ->> 'action_name',
    'released',
    planned.job ->> 'job_key',
    (planned.job ->> 'asking')::integer,
    planned.position::integer,
    planned.job ->> 'card_body',
    planned.job ->> 'instructions',
    planned.job ->> 'success_criterion',
    planned.job -> 'candidate',
    CASE WHEN planned.job ->> 'withdrawn_reason' IS NULL THEN NULL ELSE now() END,
    planned.job ->> 'withdrawn_reason'
  FROM jsonb_array_elements(p_page -> 'tasks') WITH ORDINALITY AS planned (job, position)
  ON CONFLICT (day_id, job_key, asking) DO UPDATE SET
    plant_id = EXCLUDED.plant_id,
    catalogue_version = EXCLUDED.catalogue_version,
    wording = EXCLUDED.wording,
    action_name = EXCLUDED.action_name,
    position = EXCLUDED.position,
    card_body = EXCLUDED.card_body,
    instructions = EXCLUDED.instructions,
    success_criterion = EXCLUDED.success_criterion,
    candidate = EXCLUDED.candidate,
    withdrawn_at = CASE
      WHEN EXCLUDED.withdrawn_reason IS NULL THEN NULL
      ELSE COALESCE(task.withdrawn_at, EXCLUDED.withdrawn_at)
    END,
    withdrawn_reason = EXCLUDED.withdrawn_reason
  WHERE task.status = 'released'
    AND NOT EXISTS (
      SELECT 1 FROM rebuild.journal_answers AS answer WHERE answer.task_id = task.id
    );

  RETURN v_day_id;
END;
$$;

CREATE FUNCTION public.rebuild_keep_cold_nights(p_cell_key text, p_nights jsonb, p_since date)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  INSERT INTO rebuild.cold_nights AS kept (cell_key, evening, low_c)
  SELECT p_cell_key, night.evening, night.low_c
  FROM jsonb_to_recordset(p_nights) AS night (evening date, low_c numeric)
  ORDER BY night.evening
  ON CONFLICT (cell_key, evening) DO UPDATE SET low_c = EXCLUDED.low_c
  WHERE kept.low_c IS DISTINCT FROM EXCLUDED.low_c;

  RETURN COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object('evening', kept.evening, 'low_c', kept.low_c) ORDER BY kept.evening
    )
    FROM rebuild.cold_nights AS kept
    WHERE kept.cell_key = p_cell_key AND kept.evening >= p_since
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_read_journal_day(p_person_id uuid, p_local_date date)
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
        'catalogue_version', task.catalogue_version,
        'card_body', task.card_body,
        'instructions', task.instructions,
        'success_criterion', task.success_criterion
      ) ORDER BY task.position NULLS LAST, task.shown_at, task.id)
      FROM rebuild.journal_tasks AS task
      WHERE task.day_id = v_day.id
        AND NOT (
          task.status = 'released'
          AND (
            task.withdrawn_reason IS NOT NULL
            OR EXISTS (
              SELECT 1
              FROM rebuild.journal_tasks AS earlier
              JOIN rebuild.journal_days AS earlier_day ON earlier_day.id = earlier.day_id
              JOIN rebuild.journal_answers AS answer ON answer.task_id = earlier.id
              WHERE earlier.person_id = p_person_id
                AND earlier.job_key = task.job_key
                AND earlier.id <> task.id
                AND earlier_day.local_date <= p_local_date
                AND answer.outcome = 'done'
            )
          )
        )
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rebuild_list_journal_gardens() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_read_journal_garden(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_write_journal_page(uuid, date, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_keep_cold_nights(text, jsonb, date) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.rebuild_list_journal_gardens() TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_read_journal_garden(uuid, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_write_journal_page(uuid, date, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_keep_cold_nights(text, jsonb, date) TO service_role;
