-- The week a garden was planned against, kept with the garden.
--
-- Onboarding step 6 asks how much time a gardener has in a week and says "This
-- sets how many jobs I hand you in a week". 0012 gave that answer a column,
-- profiles.weekly_time_budget, and nothing has ever written it: the answer went
-- onto the season on the device and stopped there. The generated season file
-- says as much where it carries the band, "profiles.weekly_time_budget is its
-- real home; it lives here until the app writes that table at run time".
--
-- That was invisible until a phone could read a garden back. A gardener whose
-- handset is replaced now gets their spaces, their containers and their plants
-- again, and a plan rebuilt against the column's default rather than against
-- what they answered, which is fewer jobs a week than they asked for and
-- nothing on any screen to say why. WEEKLY_RELEASE_CAP_BY_TIME_BUDGET in
-- packages/domain/src/constants.ts is where the band becomes that number.
--
-- ---------------------------------------------------------------------------
-- What changes.
-- ---------------------------------------------------------------------------
--
-- One optional field on the document create_garden already takes, and one
-- UPDATE against the caller's own profile row. Everything is additive: no
-- table, column, policy, grant or index moves, the function keeps its
-- signature and its return type, so CREATE OR REPLACE is enough and nothing is
-- dropped.
--
-- It travels with the garden rather than through a function of its own because
-- it is the answer the plan beside those rows was built against. One call is
-- one transaction, so a garden cannot reach the database carrying a week that
-- did not, which is the same reason a garden is one document rather than six
-- calls.
--
-- A build already in a gardener's hand sends no such field, and a document
-- without one leaves the profile exactly as it stands. The column has a default
-- and a gardener may have answered before, so writing one anyway would replace
-- an answer with an assumption.
--
-- The signed-in role gains nothing. It still holds SELECT and EXECUTE and no
-- write privilege on profiles at all; the function is SECURITY DEFINER and
-- takes the profile from the session, so a caller cannot name somebody else's
-- row.

CREATE OR REPLACE FUNCTION create_garden(p_garden jsonb) RETURNS jsonb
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
  -- The week the gardener said they have, which is the one field of the
  -- document that is not about the garden. Null where the caller did not say.
  v_time_budget  weekly_time_budget := nullif(p_garden ->> 'time_budget', '')::weekly_time_budget;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'create_garden needs a signed-in caller';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_caller) THEN
    RAISE EXCEPTION 'this gardener has no profile row, so they can own nothing yet';
  END IF;

  -- The gardener's own answer, before anything else is written, so a garden and
  -- the week it was planned against arrive in one transaction or not at all.
  -- Left alone where the caller said nothing: the column has a default and the
  -- gardener may have answered before, so overwriting it with a guess would
  -- replace an answer with an assumption.
  IF v_time_budget IS NOT NULL THEN
    UPDATE profiles SET weekly_time_budget = v_time_budget WHERE id = v_caller;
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
-- No second write path for the week. The You screen will let a gardener change
-- it, and that is a function of its own with a reader in front of it; adding
-- one here would be a grant nothing calls.
--
-- Nothing for the two unit settings, which sit in the same row and are still
-- written by nobody. They are a display preference rather than something a plan
-- is built from: a season re-renders every sentence when one changes, so a
-- handset that comes back holding the wrong one is a tap away from right. The
-- week is not, because it decides how much work exists.
