ALTER TABLE rebuild.people
  ADD COLUMN trellis_role text
  CHECK (trellis_role IS NULL OR trellis_role IN ('friends_and_family', 'super_admin'));

CREATE TABLE rebuild.offerings (
  offering_key text NOT NULL,
  plan text NOT NULL,
  limit_value numeric,
  PRIMARY KEY (offering_key, plan)
);

CREATE TABLE rebuild.add_ons (
  person_id uuid PRIMARY KEY REFERENCES rebuild.people (id),
  plan text NOT NULL DEFAULT 'free',
  plants_limit integer NOT NULL DEFAULT 10,
  spaces_limit integer NOT NULL DEFAULT 1,
  credits numeric,
  other_limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX rebuild_add_ons_plan ON rebuild.add_ons (plan);

ALTER TABLE rebuild.offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE rebuild.add_ons ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON rebuild.offerings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON rebuild.add_ons FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rebuild.offerings TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON rebuild.add_ons TO service_role;

INSERT INTO rebuild.offerings (offering_key, plan, limit_value)
VALUES
  ('plants', 'free', 10),
  ('spaces', 'free', 1),
  ('credits', 'free', NULL),
  ('plants', 'credits', NULL),
  ('spaces', 'credits', NULL),
  ('credits', 'credits', NULL),
  ('plants', 'monthly', NULL),
  ('spaces', 'monthly', NULL),
  ('credits', 'monthly', NULL),
  ('plants', 'seasonal', NULL),
  ('spaces', 'seasonal', NULL),
  ('credits', 'seasonal', NULL),
  ('plants', 'yearly', NULL),
  ('spaces', 'yearly', NULL),
  ('credits', 'yearly', NULL);

INSERT INTO rebuild.add_ons (person_id)
SELECT id FROM rebuild.people
ON CONFLICT (person_id) DO NOTHING;

CREATE FUNCTION rebuild.higher_limit(p_current numeric, p_plan numeric)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_current IS NULL THEN p_plan
    WHEN p_plan IS NULL THEN p_current
    WHEN p_plan > p_current THEN p_plan
    ELSE p_current
  END;
$$;

CREATE FUNCTION rebuild.offering_limit(p_plan text, p_key text)
RETURNS numeric
LANGUAGE sql
STABLE
AS $$
  SELECT limit_value
  FROM rebuild.offerings
  WHERE plan = p_plan AND offering_key = p_key;
$$;

CREATE FUNCTION rebuild.add_ons_json(p_person_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v_row rebuild.add_ons%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM rebuild.add_ons WHERE person_id = p_person_id;
  IF v_row.person_id IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'plan', v_row.plan,
    'plants', v_row.plants_limit,
    'spaces', v_row.spaces_limit,
    'credits', v_row.credits,
    'other', v_row.other_limits
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_ensure_person(p_clerk_user_id text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_plants integer;
  v_spaces integer;
  v_credits numeric;
BEGIN
  IF p_clerk_user_id IS NULL OR p_clerk_user_id = '' THEN
    RAISE EXCEPTION 'rebuild_ensure_person needs a Clerk user id';
  END IF;
  INSERT INTO rebuild.people (clerk_user_id)
  VALUES (p_clerk_user_id)
  ON CONFLICT (clerk_user_id) DO UPDATE
    SET clerk_user_id = EXCLUDED.clerk_user_id
  RETURNING id INTO v_id;
  v_plants := COALESCE(rebuild.offering_limit('free', 'plants'), 10)::integer;
  v_spaces := COALESCE(rebuild.offering_limit('free', 'spaces'), 1)::integer;
  v_credits := rebuild.offering_limit('free', 'credits');
  INSERT INTO rebuild.add_ons (person_id, plan, plants_limit, spaces_limit, credits)
  VALUES (v_id, 'free', v_plants, v_spaces, v_credits)
  ON CONFLICT (person_id) DO NOTHING;
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.rebuild_set_trellis_role(p_person_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  IF p_role IS NOT NULL AND p_role NOT IN ('friends_and_family', 'super_admin') THEN
    RAISE EXCEPTION 'rebuild_set_trellis_role does not know that role';
  END IF;
  UPDATE rebuild.people
  SET trellis_role = p_role
  WHERE id = p_person_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rebuild_set_trellis_role found no person';
  END IF;
END;
$$;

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
      'clerk_user_id', v_person.clerk_user_id,
      'trellis_role', v_person.trellis_role,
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
    'add_ons', rebuild.add_ons_json(p_person_id),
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

CREATE FUNCTION public.rebuild_read_add_ons(p_person_id uuid)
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
    RAISE EXCEPTION 'rebuild_read_add_ons found no person';
  END IF;
  RETURN jsonb_build_object(
    'person_id', v_person.id,
    'clerk_user_id', v_person.clerk_user_id,
    'trellis_role', v_person.trellis_role,
    'add_ons', rebuild.add_ons_json(p_person_id)
  );
END;
$$;

CREATE FUNCTION public.rebuild_list_add_ons()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'person_id', person.id,
      'clerk_user_id', person.clerk_user_id,
      'trellis_role', person.trellis_role,
      'add_ons', rebuild.add_ons_json(person.id)
    ) ORDER BY person.created_at)
    FROM rebuild.people AS person
    WHERE person.deleted_at IS NULL
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.rebuild_raise_add_on(
  p_person_id uuid,
  p_offering_key text,
  p_limit numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_row rebuild.add_ons%ROWTYPE;
  v_current numeric;
  v_other jsonb;
BEGIN
  IF p_offering_key IS NULL OR p_offering_key = '' THEN
    RAISE EXCEPTION 'rebuild_raise_add_on needs an offering';
  END IF;
  IF p_limit IS NULL OR p_limit < 0 THEN
    RAISE EXCEPTION 'rebuild_raise_add_on needs a limit that is zero or more';
  END IF;
  SELECT * INTO v_row FROM rebuild.add_ons WHERE person_id = p_person_id;
  IF v_row.person_id IS NULL THEN
    RAISE EXCEPTION 'rebuild_raise_add_on found no add-ons';
  END IF;
  IF p_offering_key = 'plants' THEN
    v_current := v_row.plants_limit;
  ELSIF p_offering_key = 'spaces' THEN
    v_current := v_row.spaces_limit;
  ELSIF p_offering_key = 'credits' THEN
    v_current := v_row.credits;
  ELSE
    v_current := NULLIF(v_row.other_limits ->> p_offering_key, '')::numeric;
  END IF;
  IF v_current IS NOT NULL AND p_limit <= v_current THEN
    RAISE EXCEPTION 'a raised limit must be higher than the limit the account already holds';
  END IF;
  IF p_offering_key = 'plants' THEN
    UPDATE rebuild.add_ons
    SET plants_limit = p_limit::integer, updated_at = now()
    WHERE person_id = p_person_id;
  ELSIF p_offering_key = 'spaces' THEN
    UPDATE rebuild.add_ons
    SET spaces_limit = p_limit::integer, updated_at = now()
    WHERE person_id = p_person_id;
  ELSIF p_offering_key = 'credits' THEN
    UPDATE rebuild.add_ons
    SET credits = p_limit, updated_at = now()
    WHERE person_id = p_person_id;
  ELSE
    v_other := v_row.other_limits || jsonb_build_object(p_offering_key, p_limit);
    UPDATE rebuild.add_ons
    SET other_limits = v_other, updated_at = now()
    WHERE person_id = p_person_id;
  END IF;
  RETURN rebuild.add_ons_json(p_person_id);
END;
$$;

CREATE FUNCTION public.rebuild_apply_plan(p_person_id uuid, p_plan text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_row rebuild.add_ons%ROWTYPE;
  v_plants numeric;
  v_spaces numeric;
  v_credits numeric;
  v_other jsonb;
  v_offering record;
BEGIN
  IF p_plan IS NULL OR p_plan = '' THEN
    RAISE EXCEPTION 'rebuild_apply_plan needs a plan';
  END IF;
  SELECT * INTO v_row FROM rebuild.add_ons WHERE person_id = p_person_id;
  IF v_row.person_id IS NULL THEN
    RAISE EXCEPTION 'rebuild_apply_plan found no add-ons';
  END IF;
  v_plants := rebuild.higher_limit(v_row.plants_limit, rebuild.offering_limit(p_plan, 'plants'));
  v_spaces := rebuild.higher_limit(v_row.spaces_limit, rebuild.offering_limit(p_plan, 'spaces'));
  v_credits := rebuild.higher_limit(v_row.credits, rebuild.offering_limit(p_plan, 'credits'));
  v_other := v_row.other_limits;
  FOR v_offering IN
    SELECT offering_key, limit_value
    FROM rebuild.offerings
    WHERE plan = p_plan
      AND offering_key NOT IN ('plants', 'spaces', 'credits')
  LOOP
    v_other := v_other || jsonb_build_object(
      v_offering.offering_key,
      rebuild.higher_limit(
        NULLIF(v_other ->> v_offering.offering_key, '')::numeric,
        v_offering.limit_value
      )
    );
  END LOOP;
  UPDATE rebuild.add_ons
  SET
    plan = p_plan,
    plants_limit = COALESCE(v_plants, plants_limit)::integer,
    spaces_limit = COALESCE(v_spaces, spaces_limit)::integer,
    credits = v_credits,
    other_limits = v_other,
    updated_at = now()
  WHERE person_id = p_person_id;
  RETURN rebuild.add_ons_json(p_person_id);
END;
$$;

CREATE FUNCTION public.rebuild_list_offerings()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'offering_key', offering.offering_key,
      'plan', offering.plan,
      'limit_value', offering.limit_value
    ) ORDER BY offering.plan, offering.offering_key)
    FROM rebuild.offerings AS offering
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.rebuild_set_offering(
  p_plan text,
  p_offering_key text,
  p_limit numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  IF p_plan IS NULL OR p_plan = '' OR p_offering_key IS NULL OR p_offering_key = '' THEN
    RAISE EXCEPTION 'rebuild_set_offering needs a plan and an offering';
  END IF;
  IF p_limit IS NOT NULL AND p_limit < 0 THEN
    RAISE EXCEPTION 'rebuild_set_offering needs a limit that is zero or more';
  END IF;
  INSERT INTO rebuild.offerings (offering_key, plan, limit_value)
  VALUES (p_offering_key, p_plan, p_limit)
  ON CONFLICT (offering_key, plan) DO UPDATE
    SET limit_value = EXCLUDED.limit_value;
  RETURN jsonb_build_object(
    'offering_key', p_offering_key,
    'plan', p_plan,
    'limit_value', p_limit
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_create_space(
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
  v_limit integer;
  v_role text;
BEGIN
  SELECT trellis_role INTO v_role
  FROM rebuild.people
  WHERE id = p_person_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rebuild_create_space found no person';
  END IF;
  SELECT count(*) INTO v_count FROM rebuild.spaces WHERE person_id = p_person_id;
  IF v_role IS DISTINCT FROM 'friends_and_family' THEN
    SELECT spaces_limit INTO v_limit FROM rebuild.add_ons WHERE person_id = p_person_id;
    v_limit := COALESCE(v_limit, 1);
    IF v_count >= v_limit THEN
      RAISE EXCEPTION 'this account holds no more garden spaces';
    END IF;
  END IF;
  INSERT INTO rebuild.spaces (person_id, setting, outdoor_kind, greenhouse_kind, name)
  VALUES (p_person_id, p_setting, p_outdoor_kind, p_greenhouse_kind, p_name)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_add_planting(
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
  v_limit integer;
  v_role text;
BEGIN
  SELECT trellis_role INTO v_role
  FROM rebuild.people
  WHERE id = p_person_id AND deleted_at IS NULL;
  SELECT space_id INTO v_space
  FROM rebuild.containers
  WHERE id = p_container_id AND person_id = p_person_id;
  IF v_space IS NULL THEN
    RAISE EXCEPTION 'rebuild_add_planting found no container';
  END IF;
  SELECT count(*) INTO v_count FROM rebuild.plantings WHERE person_id = p_person_id;
  IF v_role IS DISTINCT FROM 'friends_and_family' THEN
    SELECT plants_limit INTO v_limit FROM rebuild.add_ons WHERE person_id = p_person_id;
    v_limit := COALESCE(v_limit, 10);
    IF v_count >= v_limit THEN
      RAISE EXCEPTION 'this account holds no more plants';
    END IF;
  END IF;
  INSERT INTO rebuild.plantings (
    person_id, space_id, container_id, plant_id, catalogue_version
  )
  VALUES (p_person_id, v_space, p_container_id, p_plant_id, p_catalogue_version)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_delete_person(p_person_id uuid)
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
  DELETE FROM rebuild.add_ons WHERE person_id = p_person_id;
  DELETE FROM rebuild.people WHERE id = p_person_id;
END;
$$;

REVOKE ALL ON FUNCTION rebuild.higher_limit(numeric, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION rebuild.offering_limit(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION rebuild.add_ons_json(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_set_trellis_role(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_read_add_ons(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_list_add_ons() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_raise_add_on(uuid, text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_apply_plan(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_list_offerings() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_set_offering(text, text, numeric) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION rebuild.higher_limit(numeric, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION rebuild.offering_limit(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION rebuild.add_ons_json(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_set_trellis_role(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_read_add_ons(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_list_add_ons() TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_raise_add_on(uuid, text, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_apply_plan(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_list_offerings() TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_set_offering(text, text, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_ensure_person(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_read_garden(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_create_space(uuid, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_add_planting(uuid, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_delete_person(uuid) TO service_role;
