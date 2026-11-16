-- The hours outside the hardening-off run in progress last asked for, so a run that lengthens never asks for fewer.
-- decisions/0111

ALTER TABLE plantings
  ADD COLUMN hardening_hours_shown smallint
    CONSTRAINT hardening_hours_shown_is_positive CHECK (hardening_hours_shown > 0);

COMMENT ON COLUMN plantings.hardening_hours_shown IS
  'The most hours outside the hardening-off run in progress has asked for, or null where none was recorded. Read by the harden_off rule in @trellis/task-engine as the floor for the next day''s hours.';

DROP FUNCTION set_hardening_progress(uuid, smallint, date, smallint);

CREATE FUNCTION set_hardening_progress(
  p_planting uuid,
  p_days smallint,
  p_on date,
  p_run_days smallint DEFAULT NULL,
  p_hours_shown smallint DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_hardening_progress needs a signed-in caller';
  END IF;
  IF p_days IS NULL OR p_on IS NULL THEN
    RAISE EXCEPTION 'a day of the run was done on a day, and this names none';
  END IF;
  IF p_days < 1 THEN
    RAISE EXCEPTION 'a run that has not begun says nothing, and nothing un-begins one';
  END IF;
  IF p_on > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'a day of the run cannot have been done after today';
  END IF;

  SELECT p.id INTO v_owned
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  UPDATE plantings
     SET hardening_off_days_done = p_days,
         last_hardened_off_on    = p_on
   WHERE id = v_owned
     AND p_days > hardening_off_days_done;

  UPDATE plantings
     SET hardening_run_days = greatest(hardening_run_days, p_run_days)
   WHERE id = v_owned
     AND p_run_days IS NOT NULL;

  UPDATE plantings
     SET hardening_hours_shown = greatest(hardening_hours_shown, p_hours_shown)
   WHERE id = v_owned
     AND p_hours_shown IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION set_hardening_progress(uuid, smallint, date, smallint, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_hardening_progress(uuid, smallint, date, smallint, smallint) TO authenticated;

-- The two functions that write a new planting, now carrying the hours last shown.

CREATE OR REPLACE FUNCTION add_space(p_space jsonb) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller       uuid := current_profile_id();
  v_location     uuid;
  v_space        uuid;
  v_greenhouse   jsonb    := p_space -> 'greenhouse';
  v_has_glass    boolean  := v_greenhouse IS NOT NULL AND v_greenhouse <> 'null'::jsonb;
  v_under_glass  boolean  := (p_space -> 'space' ->> 'exposure') = 'greenhouse';
  v_item         jsonb;
  v_container    uuid;
  v_containers   jsonb := '{}'::jsonb;
  v_plantings    jsonb := '{}'::jsonb;
  v_planting     uuid;
  v_crop         uuid;
  v_crop_version integer;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_space needs a signed-in caller';
  END IF;
  SELECT id INTO v_location
    FROM locations
   WHERE id = (p_space ->> 'location_id')::uuid
     AND profile_id = v_caller;
  IF v_location IS NULL THEN
    RAISE EXCEPTION 'this gardener has no place with that identifier';
  END IF;

  INSERT INTO garden_spaces (
    profile_id, name, exposure, placement, purpose, location_id,
    aspect_degrees, has_window, sun_hours_estimate, shade_level, grow_light, device_id
  )
  SELECT
    v_caller, s.name, s.exposure, s.placement, s.purpose, v_location,
    s.aspect_degrees, s.has_window, s.sun_hours_estimate, s.shade_level, s.grow_light, nullif(s.key, '')
  FROM jsonb_to_record(p_space -> 'space') AS s(
    key                text,
    name               text,
    exposure           exposure,
    placement          space_placement,
    purpose            space_purpose,
    aspect_degrees     smallint,
    has_window         boolean,
    sun_hours_estimate real,
    shade_level        shade_level,
    grow_light         grow_light
  )
  RETURNING id INTO v_space;
  IF v_has_glass <> coalesce(v_under_glass, false) THEN
    RAISE EXCEPTION 'a greenhouse carries a greenhouse profile, and nothing else may';
  END IF;

  IF v_has_glass THEN
    INSERT INTO greenhouse_profiles (
      garden_space_id, structure, heating, heater_set_point_c, ventilation,
      shading, thermometer, glazing_layers, floor_area_m2
    )
    SELECT
      v_space, g.structure, g.heating, g.heater_set_point_c, g.ventilation,
      g.shading, g.thermometer, g.glazing_layers, g.floor_area_m2
    FROM jsonb_to_record(v_greenhouse) AS g(
      structure          greenhouse_structure,
      heating            greenhouse_heating,
      heater_set_point_c real,
      ventilation        greenhouse_ventilation,
      shading            greenhouse_shading,
      thermometer        greenhouse_thermometer,
      glazing_layers     smallint,
      floor_area_m2      real
    );
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(p_space -> 'containers', '[]'::jsonb))
  LOOP
    IF coalesce(v_item ->> 'key', '') = '' THEN
      RAISE EXCEPTION 'every container needs the name its plantings call it by';
    END IF;
    INSERT INTO containers (
      garden_space_id, kind, type, material, label, depth_cm, depth_band, length_cm, length_band,
      width_cm, width_band, volume_l, growing_medium, already_filled, quantity, device_id
    )
    SELECT v_space, c.kind, c.type, c.material, c.label, c.depth_cm, c.depth_band, c.length_cm, c.length_band,
           c.width_cm, c.width_band, c.volume_l, c.growing_medium,
           c.already_filled, c.quantity, c.key
    FROM jsonb_to_record(v_item) AS c(
      key            text,
      kind           container_kind,
      type           container_type,
      material       container_material,
      label          text,
      depth_cm       real,
      depth_band     container_depth_band,
      length_cm      real,
      length_band    container_length_band,
      width_cm       real,
      width_band     container_length_band,
      volume_l       real,
      growing_medium growing_medium,
      already_filled boolean,
      quantity       smallint
    )
    RETURNING id INTO v_container;
    v_containers := v_containers || jsonb_build_object(v_item ->> 'key', v_container);
  END LOOP;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(p_space -> 'plantings', '[]'::jsonb))
  LOOP
    v_container := (v_containers ->> (v_item ->> 'container_key'))::uuid;
    IF v_container IS NULL THEN
      RAISE EXCEPTION 'a planting names container %, which this space does not declare',
        coalesce(v_item ->> 'container_key', 'nothing');
    END IF;
    SELECT id, published_version INTO v_crop, v_crop_version
      FROM crops WHERE slug = v_item ->> 'crop_slug';
    IF v_crop IS NULL THEN
      RAISE EXCEPTION 'this project has not published %, so nothing can be planted from it',
        coalesce(v_item ->> 'crop_slug', 'that crop');
    END IF;

    INSERT INTO plantings (
      garden_space_id, container_id, crop_id, crop_version, cultivar, quantity,
      propagation_method, source, started_at, current_stage_key,
      stage_entered_at, planting_year_index, status, raised_under_cover,
      last_watered_on, hardening_off_days_done, last_hardened_off_on,
      hardening_run_days, hardening_hours_shown
    )
    SELECT
      v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
      p.propagation_method, p.source, p.started_at, p.current_stage_key,
      p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover,
      p.last_watered_on, coalesce(p.hardening_off_days_done, 0), p.last_hardened_off_on,
      p.hardening_run_days, p.hardening_hours_shown
    FROM jsonb_to_record(v_item) AS p(
      cultivar            text,
      quantity            smallint,
      propagation_method  propagation_method,
      source              planting_source,
      started_at          timestamptz,
      current_stage_key   stage_key,
      stage_entered_at    timestamptz,
      planting_year_index smallint,
      status                  planting_status,
      raised_under_cover      boolean,
      last_watered_on         date,
      hardening_off_days_done smallint,
      last_hardened_off_on    date,
      hardening_run_days      smallint,
      hardening_hours_shown   smallint
    )
    RETURNING id INTO v_planting;

    IF coalesce(v_item ->> 'key', '') <> '' THEN
      v_plantings := v_plantings || jsonb_build_object(v_item ->> 'key', v_planting);
    END IF;
  END LOOP;
  RETURN jsonb_build_object(
    'space', v_space, 'location', v_location,
    'containers', v_containers, 'plantings', v_plantings);
END;
$$;

REVOKE ALL ON FUNCTION add_space(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_space(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION add_planting(p_planting jsonb) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller       uuid := current_profile_id();
  v_space        uuid;
  v_container    uuid;
  v_crop         uuid;
  v_crop_version integer;
  v_planting     uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_planting needs a signed-in caller';
  END IF;
  SELECT id INTO v_space
    FROM garden_spaces
   WHERE id = (p_planting ->> 'garden_space_id')::uuid
     AND profile_id = v_caller
     AND archived_at IS NULL;
  IF v_space IS NULL THEN
    RAISE EXCEPTION 'this gardener has no space with that identifier';
  END IF;

  SELECT id INTO v_container
    FROM containers
   WHERE id = (p_planting ->> 'container_id')::uuid
     AND garden_space_id = v_space;
  IF v_container IS NULL THEN
    RAISE EXCEPTION 'that space holds no container with that identifier';
  END IF;
  SELECT id, published_version INTO v_crop, v_crop_version
    FROM crops WHERE slug = p_planting ->> 'crop_slug';
  IF v_crop IS NULL THEN
    RAISE EXCEPTION 'this project has not published %, so nothing can be planted from it',
      coalesce(p_planting ->> 'crop_slug', 'that crop');
  END IF;

  INSERT INTO plantings (
    garden_space_id, container_id, crop_id, crop_version, cultivar, quantity,
    propagation_method, source, started_at, current_stage_key,
    stage_entered_at, planting_year_index, status, raised_under_cover,
    last_watered_on, hardening_off_days_done, last_hardened_off_on, hardening_run_days,
    hardening_hours_shown, device_id
  )
  SELECT
    v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
    p.propagation_method, p.source, p.started_at, p.current_stage_key,
    p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover,
    p.last_watered_on, coalesce(p.hardening_off_days_done, 0), p.last_hardened_off_on,
    p.hardening_run_days, p.hardening_hours_shown,
    nullif(p_planting ->> 'key', '')
  FROM jsonb_to_record(p_planting) AS p(
    cultivar            text,
    quantity            smallint,
    propagation_method  propagation_method,
    source              planting_source,
    started_at          timestamptz,
    current_stage_key   stage_key,
    stage_entered_at    timestamptz,
    planting_year_index smallint,
    status                  planting_status,
    raised_under_cover      boolean,
    last_watered_on         date,
    hardening_off_days_done smallint,
    last_hardened_off_on    date,
    hardening_run_days      smallint,
    hardening_hours_shown   smallint
  )
  RETURNING id INTO v_planting;

  RETURN v_planting;
END;
$$;

REVOKE ALL ON FUNCTION add_planting(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_planting(jsonb) TO authenticated;
