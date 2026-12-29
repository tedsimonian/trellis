ALTER TABLE rebuild.people
  ADD COLUMN auth_user_id uuid UNIQUE;

ALTER TABLE rebuild.people
  ALTER COLUMN clerk_user_id DROP NOT NULL;

CREATE FUNCTION public.rebuild_ensure_auth_person(p_auth_user_id uuid)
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
  IF p_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'rebuild_ensure_auth_person needs a Supabase user id';
  END IF;
  INSERT INTO rebuild.people (auth_user_id)
  VALUES (p_auth_user_id)
  ON CONFLICT (auth_user_id) DO UPDATE
    SET auth_user_id = EXCLUDED.auth_user_id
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

CREATE OR REPLACE FUNCTION public.rebuild_read_add_ons(p_person_id uuid)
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
    'auth_user_id', v_person.auth_user_id,
    'trellis_role', v_person.trellis_role,
    'add_ons', rebuild.add_ons_json(p_person_id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_list_add_ons()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'person_id', person.id,
      'auth_user_id', person.auth_user_id,
      'trellis_role', person.trellis_role,
      'add_ons', rebuild.add_ons_json(person.id)
    ) ORDER BY person.created_at)
    FROM rebuild.people AS person
    WHERE person.deleted_at IS NULL
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.rebuild_list_people()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', person.id,
      'auth_user_id', person.auth_user_id,
      'country_code', person.country_code,
      'spaces', (
        SELECT count(*) FROM rebuild.spaces AS space WHERE space.person_id = person.id
      ),
      'containers', (
        SELECT count(*) FROM rebuild.containers AS container WHERE container.person_id = person.id
      ),
      'plantings', (
        SELECT count(*) FROM rebuild.plantings AS planting WHERE planting.person_id = person.id
      )
    ) ORDER BY person.created_at)
    FROM rebuild.people AS person
    WHERE person.deleted_at IS NULL
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.rebuild_ensure_auth_person(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_ensure_auth_person(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.rebuild_ensure_person(text) FROM service_role;
