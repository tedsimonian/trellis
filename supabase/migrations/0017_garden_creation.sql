-- The seam between the two halves of this product.
--
-- The app kept the whole garden on the device and the engine reads gardens from
-- the database, so neither knew about the other. Three things followed. The
-- reminder lane could not reach a real gardener, because there was no gardener
-- in the database to reach. Nothing on a phone survived a reinstall. And an
-- investigation on 14 August 2026 could not read the captain's own garden,
-- because `garden_spaces` held nothing but two rows a development command had
-- loaded.
--
-- This is the write path onboarding takes at its last step. Everything here is
-- additive; nothing that landed is edited.
--
-- ---------------------------------------------------------------------------
-- Why one function and one argument.
-- ---------------------------------------------------------------------------
--
-- A garden is six rows across five tables and they are worth nothing apart. A
-- space with no containers is a bed the engine plans nothing for, and a
-- location with no space is a row nobody will ever look at again. Written as
-- six calls from a phone, a lost signal halfway through would leave exactly
-- those states behind, and there is no second call coming to tidy them up. One
-- function call is one transaction, so the garden either arrives whole or does
-- not arrive.
--
-- The argument is one `jsonb` document rather than a parameter list for the
-- same reason: the containers and the plantings are lists, and a list of
-- records is not something a scalar parameter can carry. `@trellis/db/garden`
-- is the TypeScript that builds it, and it is the same module
-- `tools/dev-garden` maps a committed fixture through, so the shape a phone
-- writes and the shape a fixture writes cannot drift apart.
--
-- Every field is named below in a `jsonb_to_record` column list, so a key the
-- function does not name is ignored rather than written. That is what stops a
-- caller reaching a column this function has no business handing it:
-- `profile_id` comes from the session, the identities come from Postgres, and
-- `archived_at` is not something a garden is created with.
--
-- SECURITY DEFINER for the reason every other write path here is: the signed-in
-- role holds no INSERT privilege anywhere in this schema and does not gain one
-- here, it gains this. The search path is pinned for the same reason it is
-- pinned there.
--
-- ---------------------------------------------------------------------------
-- What it deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It is not idempotent and it does not try to be. A garden carries no identity
-- of its own before this call, so a second call could only guess whether it was
-- being asked to repeat itself or to add a second bed, and a gardener who
-- really does have two identical beds must be able to say so. The caller
-- therefore never retries: a request that timed out may well have landed, and
-- asking again is how one garden becomes two. `register_push_device` can upsert
-- because a token is its own identity; a garden has none.
--
-- It writes nothing on `profiles`. The weekly time budget onboarding asks for
-- at step 6 is a profile column with a write path of its own still to come, and
-- 0012 already settled that posture: a setting the gardener has since corrected
-- must not be rewritten by a later call. Until that path exists the column
-- keeps its own default and the phone keeps the gardener's answer.

-- ---------------------------------------------------------------------------
-- 1. The climate cell.
-- ---------------------------------------------------------------------------

-- A cell is the one thing in a garden that is not the gardener's.
--
-- It is a derived cache keyed on a coordinate rounded to a tenth of a degree,
-- and `readClimateCell` in the engine refuses to plan a season without one:
-- deriving a cell is an archive fetch of thirty years of daily temperatures,
-- which is not a thing to do inside a scheduled pass, and inventing one is not
-- a thing to do at all. The phone derives it from that same archive during
-- onboarding, so the honest thing is to write what it measured.
--
-- ON CONFLICT DO NOTHING, and that is a security property rather than a
-- convenience. Two gardeners a mile apart share a cell, so an upsert would let
-- either of them rewrite the frost dates the other is planned against. The
-- first measurement of a cell stands, and a cell that needs correcting is
-- corrected by `pnpm climate:derive` and a load, not by whoever signed up next.
--
-- The measured cell and never the guarded one: the terrain guard runs where a
-- cell is read, and storing its output would run it twice on the same cell.

-- ---------------------------------------------------------------------------
-- 2. The function.
-- ---------------------------------------------------------------------------

CREATE FUNCTION create_garden(p_garden jsonb) RETURNS uuid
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
  -- one document, before either of them has a database identity at all.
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

  RETURN v_space;
END;
$$;

REVOKE ALL ON FUNCTION create_garden(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_garden(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No new grant on any of the five tables this writes. The signed-in role still
-- holds SELECT and nothing else, everywhere, and the read policies 0006 wrote
-- already scope every row this creates to the gardener who owns it: the space
-- keys on `profile_id`, and its containers, plantings and greenhouse profile
-- key on the space. A new client-writable thing is a new function of this
-- shape, never a new grant.
--
-- No delete and no update path. Changing a garden is the Garden tab's own slice
-- and it needs a design system answer for what a gardener may change after the
-- fact; `purge_profile` in 0006 is still the only route a row ever leaves by.
