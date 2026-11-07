-- The identities a garden keeps, handed back to the phone that built it.
--
-- 0017 mints six rows across five tables and returned one identifier, the
-- space's. 0018 then added `add_planting`, which needs two: the space a plant
-- goes into and the container it stands in. So the phone could not call it. The
-- garden it draws is keyed on identifiers the device minted, and nothing on the
-- device names the row Postgres wrote, so a plant added after setting up landed
-- on the phone's own copy and reached the database never. It was lost with the
-- handset.
--
-- Both halves of the answer are already here and neither is new work: the
-- identities exist inside `create_garden` at the moment it runs, and `v_containers`
-- below already holds each container's under the name the garden calls it by,
-- because the plantings in the same document need it. This returns them instead
-- of throwing them away.
--
-- ---------------------------------------------------------------------------
-- Why the function is dropped and written again.
-- ---------------------------------------------------------------------------
--
-- Postgres will not change a function's return type in place: `CREATE OR REPLACE`
-- refuses, and a drop is the only route. Nothing that holds data is touched, and
-- no row is read, moved or deleted by this file. Every table, column, policy and
-- grant 0017 wrote stands exactly as it stood.
--
-- It is safe for a build already in a gardener's hand, because no caller has ever
-- read the value. `apps/app/src/garden/writes/post-garden.ts` reads the error and
-- discards the rest, which is the only reason the gap this closes existed at all.
-- An older app therefore keeps writing gardens against the new function and
-- ignores a document instead of ignoring a uuid.
--
-- ---------------------------------------------------------------------------
-- What it returns, and what it does not.
-- ---------------------------------------------------------------------------
--
-- `{"space": <uuid>, "containers": {<key>: <uuid>}}`, where each key is the name
-- the caller's own document gave that container. The caller sent those keys, so
-- reading the map needs nothing the caller does not already hold, and the keys
-- themselves are still never stored: they exist for the length of one call.
--
-- No planting identities. A planting in the document carries no key to return one
-- under, and nothing reads a planting's identity yet: `supply_marks` and
-- `planting_stage_events` are the two writes that would, and both are still
-- ungranted and unwritten. Returning an identity nothing reads, under a key
-- invented here to carry it, would be this function declaring a contract no
-- caller asked for. The key arrives with the reader.

DROP FUNCTION create_garden(jsonb);

CREATE FUNCTION create_garden(p_garden jsonb) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller       uuid := current_profile_id();
  v_cell         text;
  v_location     uuid;
  v_space        uuid;
  v_greenhouse   jsonb    := p_garden -> 'greenhouse';
  v_has_glass    boolean  := v_greenhouse IS NOT NULL AND v_greenhouse <> 'null'::jsonb;
  v_under_glass  boolean  := (p_garden -> 'space' ->> 'exposure') = 'greenhouse';
  v_item         jsonb;
  v_container    uuid;
  -- The identity Postgres gave each container, under the name the garden calls
  -- it by. Never stored: it exists so a planting can name its container inside
  -- one document, before either of them has a database identity at all, and it
  -- is handed back at the end so the caller can name the same rows again.
  v_containers   jsonb := '{}'::jsonb;
  v_crop         uuid;
  v_crop_version integer;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'create_garden needs a signed-in caller';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_caller) THEN
    RAISE EXCEPTION 'this gardener has no profile row, so they can own nothing yet';
  END IF;

  v_cell := p_garden -> 'climate_cell' ->> 'cell_key';
  IF coalesce(btrim(coalesce(v_cell, '')), '') = '' THEN
    RAISE EXCEPTION 'a garden needs the climate cell its place sits in';
  END IF;

  INSERT INTO climate_cells (
    cell_key, latitude, longitude, hardiness_zone, zone_source,
    derived_hardiness_zone, mean_annual_extreme_min_c,
    last_frost_doy_p10, last_frost_doy_p50, last_frost_doy_p90,
    first_frost_doy_p10, first_frost_doy_p50, first_frost_doy_p90,
    growing_season_days, soil_temp_10c_doy, source_note, computed_at
  )
  SELECT
    c.cell_key, c.latitude, c.longitude, c.hardiness_zone, c.zone_source,
    c.derived_hardiness_zone, c.mean_annual_extreme_min_c,
    c.last_frost_doy_p10, c.last_frost_doy_p50, c.last_frost_doy_p90,
    c.first_frost_doy_p10, c.first_frost_doy_p50, c.first_frost_doy_p90,
    c.growing_season_days, c.soil_temp_10c_doy, c.source_note, c.computed_at
  FROM jsonb_to_record(p_garden -> 'climate_cell') AS c(
    cell_key                  text,
    latitude                  double precision,
    longitude                 double precision,
    hardiness_zone            text,
    zone_source               zone_source,
    derived_hardiness_zone    text,
    mean_annual_extreme_min_c double precision,
    last_frost_doy_p10        smallint,
    last_frost_doy_p50        smallint,
    last_frost_doy_p90        smallint,
    first_frost_doy_p10       smallint,
    first_frost_doy_p50       smallint,
    first_frost_doy_p90       smallint,
    growing_season_days       smallint,
    soil_temp_10c_doy         smallint,
    source_note               text,
    computed_at               timestamptz
  )
  ON CONFLICT (cell_key) DO NOTHING;

  -- The cell key is taken from the cell that was just written rather than from
  -- a second field on the location, because a key carried twice is a key that
  -- can disagree with the cell it names.
  INSERT INTO locations (
    profile_id, label, latitude, longitude, timezone, country, admin1, source,
    climate_cell_key
  )
  SELECT
    v_caller, l.label, l.latitude, l.longitude, l.timezone, l.country, l.admin1,
    l.source, v_cell
  FROM jsonb_to_record(p_garden -> 'location') AS l(
    label     text,
    latitude  double precision,
    longitude double precision,
    timezone  text,
    country   char(2),
    admin1    text,
    source    location_source
  )
  RETURNING id INTO v_location;

  INSERT INTO garden_spaces (
    profile_id, name, exposure, placement, purpose, location_id,
    aspect_degrees, sun_hours_estimate, shade_level, grow_light
  )
  SELECT
    v_caller, s.name, s.exposure, s.placement, s.purpose, v_location,
    s.aspect_degrees, s.sun_hours_estimate, s.shade_level, s.grow_light
  FROM jsonb_to_record(p_garden -> 'space') AS s(
    name               text,
    exposure           exposure,
    placement          space_placement,
    purpose            space_purpose,
    aspect_degrees     smallint,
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
    SELECT value FROM jsonb_array_elements(coalesce(p_garden -> 'containers', '[]'::jsonb))
  LOOP
    IF coalesce(v_item ->> 'key', '') = '' THEN
      RAISE EXCEPTION 'every container needs the name its plantings call it by';
    END IF;
    INSERT INTO containers (
      garden_space_id, kind, label, depth_cm, volume_l, growing_medium, quantity
    )
    SELECT v_space, c.kind, c.label, c.depth_cm, c.volume_l, c.growing_medium, c.quantity
    FROM jsonb_to_record(v_item) AS c(
      kind           container_kind,
      label          text,
      depth_cm       real,
      volume_l       real,
      growing_medium growing_medium,
      quantity       smallint
    )
    RETURNING id INTO v_container;
    v_containers := v_containers || jsonb_build_object(v_item ->> 'key', v_container);
  END LOOP;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(p_garden -> 'plantings', '[]'::jsonb))
  LOOP
    v_container := (v_containers ->> (v_item ->> 'container_key'))::uuid;
    IF v_container IS NULL THEN
      RAISE EXCEPTION 'a planting names container %, which this garden does not declare',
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
      stage_entered_at, planting_year_index, status
    )
    SELECT
      v_space, v_container, v_crop, v_crop_version, p.cultivar, p.quantity,
      p.propagation_method, p.source, p.started_at, p.current_stage_key,
      p.stage_entered_at, p.planting_year_index, p.status
    FROM jsonb_to_record(v_item) AS p(
      cultivar            text,
      quantity            smallint,
      propagation_method  propagation_method,
      source              planting_source,
      started_at          timestamptz,
      current_stage_key   stage_key,
      stage_entered_at    timestamptz,
      planting_year_index smallint,
      status              planting_status
    );
  END LOOP;

  RETURN jsonb_build_object('space', v_space, 'containers', v_containers);
END;
$$;

REVOKE ALL ON FUNCTION create_garden(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_garden(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No column, no index and no new table. A garden written before this file
-- existed handed its identities to nobody, and there is nothing on either side
-- linking the rows the phone minted to the rows Postgres did. Adding a column to
-- carry the phone's own key would not reach those rows either, because no
-- gardener's device would ever have sent one. The app finds a garden of that age
-- by asking for the spaces it owns and reading the answer; see
-- `apps/app/src/garden/sync/link-space.ts`, which is bounded to gardens of that age
-- and links nothing once the identities are held.
--
-- No second grant, no second write path and no change to `add_planting`. The
-- signed-in role still holds SELECT and nothing else, everywhere.
