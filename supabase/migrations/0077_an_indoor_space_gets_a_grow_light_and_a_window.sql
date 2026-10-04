-- Whether an indoor space has a window, and a write for its grow light.
--
-- Setup asks an indoor gardener which way their window faces, and one answer is
-- that there is none. `aspect_degrees` holds a bearing and cannot say that, so
-- `has_window` does. Nullable, and never backfilled: a null means nobody has
-- said, which is invariant 10.

ALTER TABLE garden_spaces
  ADD COLUMN has_window boolean;

COMMENT ON COLUMN garden_spaces.has_window IS
  'Whether an indoor space has a window, or null where nobody has said. Never defaulted.';

-- ---------------------------------------------------------------------------
-- The function that writes a space, carrying the new column.
-- ---------------------------------------------------------------------------
--
-- The body is reproduced from `0070_a_container_says_what_it_is.sql` with
-- `has_window` added to the columns it writes. Nothing else moves.
-- `create_garden` passes its `space` through to `add_space` whole, so it needs
-- no change.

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
  -- The identity Postgres gave each container, under the name the document
  -- calls it by. That name is the device's own id for the container, so it is
  -- stored as `device_id`; here it lets a planting name its container inside
  -- one document, before either of them has a database identity at all, and it
  -- is handed back at the end so the caller can name the same rows again.
  v_containers   jsonb := '{}'::jsonb;
  -- The same, for the plantings. Handed back so a count can be changed on one
  -- afterwards; see `0022_changing_a_bed_and_its_plants.sql`.
  v_plantings    jsonb := '{}'::jsonb;
  v_planting     uuid;
  v_crop         uuid;
  v_crop_version integer;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_space needs a signed-in caller';
  END IF;

  -- The place, and the caller's ownership of it, in one predicate. An archived
  -- place is not a thing: `locations` carries no `archived_at`, because where a
  -- garden is is an account fact and a gardener does not retire their own town.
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

  -- A greenhouse space carries a profile and only a greenhouse space may, which
  -- is what the domain schema says and what the engine refuses to assemble a
  -- space without: with no profile nothing can tell whether a frost offset
  -- applies, and guessing is the failure that kills plants.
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

    -- The crop is resolved here rather than sent, because which row a slug means
    -- and which version of it this project has published are both facts about
    -- the project being written to. A phone that sent them would be sending back
    -- what it read from somewhere else.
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
      last_watered_on, hardening_off_days_done, last_hardened_off_on
    )
    SELECT
      v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
      p.propagation_method, p.source, p.started_at, p.current_stage_key,
      p.stage_entered_at, p.planting_year_index, p.status, p.raised_under_cover,
      p.last_watered_on, coalesce(p.hardening_off_days_done, 0), p.last_hardened_off_on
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
      last_hardened_off_on    date
    )
    RETURNING id INTO v_planting;

    IF coalesce(v_item ->> 'key', '') <> '' THEN
      v_plantings := v_plantings || jsonb_build_object(v_item ->> 'key', v_planting);
    END IF;
  END LOOP;

  -- The place is handed back although the caller supplied it, so that both
  -- writes answer with one shape and the ledger on the device records the same
  -- document whichever of them wrote the space.
  RETURN jsonb_build_object(
    'space', v_space, 'location', v_location,
    'containers', v_containers, 'plantings', v_plantings);
END;
$$;

REVOKE ALL ON FUNCTION add_space(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_space(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- A grow light.
-- ---------------------------------------------------------------------------
--
-- A grow light is hardware, and like a thermometer it can arrive after the
-- space does, so an indoor gardener can say they have one.
--
-- It refuses a space that is not indoors, as `set_greenhouse_thermometer` in
-- `0040_what_a_space_lets_you_change.sql` refuses one with no greenhouse.

CREATE FUNCTION set_space_grow_light(p_space uuid, p_grow_light grow_light)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_space_grow_light needs a signed-in caller';
  END IF;
  IF p_grow_light IS NULL THEN
    RAISE EXCEPTION 'a space has a grow light or it has none, and this says neither';
  END IF;

  SELECT s.id INTO v_owned
    FROM garden_spaces s
   WHERE s.id = p_space
     AND s.exposure = 'indoor'
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no indoor space with that identifier';
  END IF;

  UPDATE garden_spaces
     SET grow_light = p_grow_light
   WHERE id = v_owned;
END;
$$;

REVOKE ALL ON FUNCTION set_space_grow_light(uuid, grow_light) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_space_grow_light(uuid, grow_light) TO authenticated;
