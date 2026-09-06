-- A bed added to the place the gardener already gave.
--
-- `create_garden` in 0017 writes a whole garden in one transaction: a climate
-- cell, a place, a space, and everything standing in that space. The flow that
-- adds a bed after setting up calls the same function, because a bed is a space
-- with containers and plants in it and that is exactly what the function takes.
-- `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where an added
-- bed is shown reaching the account and coming back afterwards.
--
-- The cost of reusing it is a row nobody wanted. `create_garden` mints a fresh
-- `locations` row every time it is called, so a gardener with four beds added
-- one at a time has four rows describing one place. The product itself treats
-- that place as an account fact and not a bed's: `onboarding/carry-over.ts`
-- never asks for it a second time, and `cityOf` in `apps/app/src/you/city.ts`
-- reads it off the first space because "every space carries the same
-- location". Four rows for one account fact is the database disagreeing with
-- the product about what a garden is.
--
-- Nothing is visibly wrong today, because every read takes the place off a
-- space and the duplicates are never drawn. What they cost is later: a gardener
-- who corrects their town would correct one row of four, and the beds hanging
-- off the other three would keep planning against the place they have left.
--
-- ---------------------------------------------------------------------------
-- Why this is not a second mapping of the same columns.
-- ---------------------------------------------------------------------------
--
-- 0017 argues by name against writing one: "Two mappings would eventually
-- disagree about a column, and the disagreement would surface as a garden the
-- engine cannot plan for rather than as a failure anybody could read." A second
-- function writing `garden_spaces`, `greenhouse_profiles`, `containers` and
-- `plantings` beside the one that already writes them is exactly what that
-- warns about.
--
-- So there is still one mapping, and this file is where it now lives.
-- `add_space` writes those four tables, and `create_garden` is replaced by the
-- two things only it does -- the shared climate cell and the gardener's own
-- place -- followed by a call to this. Neither function can drift from the
-- other about a column, because only one of them names any.
--
-- The same split is kept in TypeScript, where the drift would show first:
-- `spaceContents` in `@trellis/db/garden` builds the space, its greenhouse, its
-- containers and its plantings once, and both `newGarden` and `newSpace` carry
-- what it returns.
--
-- ---------------------------------------------------------------------------
-- Ownership is checked here and not only in the app.
-- ---------------------------------------------------------------------------
--
-- `SECURITY DEFINER` runs as the function owner and therefore bypasses row
-- level security, so the read policies 0006 wrote do not protect this. The
-- place is looked up by its identifier *and* the caller's profile in one
-- predicate, exactly as `0018_add_planting.sql` looks up a space, so a
-- hand-made request naming somebody else's place finds nothing and is refused
-- with the same message an identifier that names nothing gets. The two are one
-- answer on purpose: a request that could tell "not yours" apart from "no such
-- place" would let a caller enumerate other gardeners' places.
--
-- There is no separate check that the caller has a profile row at all, which
-- `create_garden` makes. A place owned by the caller cannot exist without one,
-- so the lookup above already answers it.
--
-- Nothing is checked about the space beyond that, for the reason 0017 checks
-- nothing: every field is named in a `jsonb_to_record` column list, so a key
-- this function does not name is ignored rather than written. `profile_id`
-- comes from the session, `location_id` is the one just checked, the identities
-- come from Postgres, and `archived_at` is not something a bed is described
-- with.
--
-- ---------------------------------------------------------------------------
-- What it deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It is not idempotent and it does not try to be, for the reason `create_garden`
-- is not: a space carries no identity of its own before this call, and a
-- gardener who really does have two identical beds must be able to say so. The
-- caller therefore never retries; `apps/app/src/garden/catch-up.ts` reads the
-- account and hands over only a bed no row answers to.
--
-- It writes no climate cell. The place it attaches to already names one, and
-- writing a second measurement of the same coordinate is the thing 0017 refuses
-- outright: the first measurement of a cell stands, so a bed sending one could
-- only be sending a value that is thrown away. That is also why a bed described
-- on a handset that measured nothing now reaches the account, where before it
-- had nothing honest to send.
--
-- It writes nothing on `profiles`. The week the gardener has is asked once, at
-- setting up, and `onboarding/carry-over.ts` carries the answer into this flow
-- rather than asking again; sending it back would let a device's stale copy
-- overwrite an answer the gardener has since corrected, which is the posture
-- 0012 settled and 0020 kept.
--
-- It does not move a bed, change one, or take one out. Each of those is a
-- surface the design system has not drawn, and `purge_profile` in 0006 is still
-- the only route a row ever leaves by.

-- ---------------------------------------------------------------------------
-- 1. The space, and everything standing in it.
-- ---------------------------------------------------------------------------

CREATE FUNCTION add_space(p_space jsonb) RETURNS jsonb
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
  -- calls it by. Never stored: it exists so a planting can name its container
  -- inside one document, before either of them has a database identity at all,
  -- and it is handed back at the end so the caller can name the same rows again.
  v_containers   jsonb := '{}'::jsonb;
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
    aspect_degrees, sun_hours_estimate, shade_level, grow_light
  )
  SELECT
    v_caller, s.name, s.exposure, s.placement, s.purpose, v_location,
    s.aspect_degrees, s.sun_hours_estimate, s.shade_level, s.grow_light
  FROM jsonb_to_record(p_space -> 'space') AS s(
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
    SELECT value FROM jsonb_array_elements(coalesce(p_space -> 'containers', '[]'::jsonb))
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

  -- The place is handed back although the caller supplied it, so that both
  -- writes answer with one shape and the ledger on the device records the same
  -- document whichever of them wrote the space.
  RETURN jsonb_build_object('space', v_space, 'location', v_location, 'containers', v_containers);
END;
$$;

REVOKE ALL ON FUNCTION add_space(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_space(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. The garden, which is a place with the first space already in it.
-- ---------------------------------------------------------------------------
--
-- Everything about a garden that is not the space is still here: the week the
-- plan was built against, the shared climate cell, and the gardener's own
-- place. What follows those three is now one call rather than a second copy of
-- the four inserts above.
--
-- The signature and the return type are unchanged, so `CREATE OR REPLACE` is
-- enough and nothing is dropped. No table, column, policy, grant or index
-- moves.
--
-- The answer gains one field, `location`, which is the place the call minted.
-- 0019 handed back the space and each container because a later write needed
-- both and nothing on the device could name either; the place is the third
-- identity of exactly that kind, and it was thrown away for the same reason
-- until a later write needed it. A build already in a gardener's hand reads the
-- answer with a schema that refuses a field it does not know, so it records no
-- identities at all and falls back to `apps/app/src/garden/link-space.ts`,
-- which is the path that exists for a garden whose identities were never kept.

CREATE OR REPLACE FUNCTION create_garden(p_garden jsonb) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller      uuid := current_profile_id();
  v_cell        text;
  v_location    uuid;
  -- The week the gardener said they have, which is the one field of the
  -- document that is not about the garden. Null where the caller did not say.
  v_time_budget weekly_time_budget := nullif(p_garden ->> 'time_budget', '')::weekly_time_budget;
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

  -- The first space of the garden, through the one function that writes a
  -- space. The document is assembled here rather than passed through whole, so
  -- that a key `create_garden` takes cannot reach `add_space` by accident and
  -- the place it attaches to is the one just written rather than one a caller
  -- named.
  RETURN add_space(jsonb_build_object(
    'location_id', v_location,
    'space',       p_garden -> 'space',
    'greenhouse',  p_garden -> 'greenhouse',
    'containers',  coalesce(p_garden -> 'containers', '[]'::jsonb),
    'plantings',   coalesce(p_garden -> 'plantings', '[]'::jsonb)
  ));
END;
$$;

REVOKE ALL ON FUNCTION create_garden(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_garden(jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- What is deliberately absent.
-- ---------------------------------------------------------------------------
--
-- No new grant on any table. The signed-in role still holds SELECT and nothing
-- else, everywhere, and the read policies 0006 wrote already scope every row
-- this writes to the gardener who owns it.
--
-- Nothing is done about the duplicate places a garden written before this file
-- already carries. They are every one of them the same place written more than
-- once, every read takes the place off a space rather than counting rows, and
-- nothing joins two beds by their location, so a garden of that age draws and
-- plans exactly as it did. Rewriting live rows to point at one of their own
-- duplicates would be a migration editing a gardener's garden to tidy up after
-- this product, and it would have to choose which of four identical rows is the
-- real one. A bed added from here on attaches to whichever place its garden is
-- already known by, which is what stops the count growing.
