-- The usual day soil reaches the warm line, and a stored cell takes the days it lacks.
-- decisions/0115

ALTER TABLE climate_cells
  ADD COLUMN warm_soil_doy smallint,
  ADD COLUMN warm_soil_never boolean;

ALTER TABLE climate_cells
  ADD CONSTRAINT warm_soil_doy_in_year CHECK (warm_soil_doy BETWEEN 1 AND 366),
  ADD CONSTRAINT warm_soil_day_only_where_it_warms
    CHECK (coalesce(warm_soil_never = (warm_soil_doy IS NULL), warm_soil_doy IS NULL));

UPDATE climate_cells SET warm_soil_doy = 133, warm_soil_never = false WHERE cell_key = '35.14,-111.67';
UPDATE climate_cells SET warm_soil_doy = 64, warm_soil_never = false WHERE cell_key = '37.39,-5.98';
UPDATE climate_cells SET warm_soil_doy = 120, warm_soil_never = false WHERE cell_key = '37.57,126.98';
UPDATE climate_cells SET warm_soil_doy = 126, warm_soil_never = false WHERE cell_key = '44.98,-93.26';

CREATE OR REPLACE FUNCTION read_climate_cell(p_cell_key text)
RETURNS SETOF climate_cells
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    cell_key,
    split_part(cell_key, ',', 1)::double precision,
    split_part(cell_key, ',', 2)::double precision,
    hardiness_zone,
    zone_source,
    derived_hardiness_zone,
    mean_annual_extreme_min_c,
    last_frost_doy_p10,
    last_frost_doy_p50,
    last_frost_doy_p90,
    first_frost_doy_p10,
    first_frost_doy_p50,
    first_frost_doy_p90,
    growing_season_days,
    soil_temp_10c_doy,
    'Stored climate cell ' || cell_key || ', read before sign-in.',
    computed_at,
    warm_nights_doy,
    warm_soil_doy,
    warm_soil_never
  FROM climate_cells
  WHERE cell_key = p_cell_key;
$$;

REVOKE ALL ON FUNCTION read_climate_cell(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION read_climate_cell(text) TO anon, authenticated;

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
  -- The same answer said whole, which is what every build after this one sends.
  v_amount      smallint    := nullif(p_garden -> 'time_investment' ->> 'amount', '')::smallint;
  v_unit        time_unit   := nullif(p_garden -> 'time_investment' ->> 'unit', '')::time_unit;
  v_period      time_period := nullif(p_garden -> 'time_investment' ->> 'period', '')::time_period;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'create_garden needs a signed-in caller';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_caller) THEN
    RAISE EXCEPTION 'this gardener has no profile row, so they can own nothing yet';
  END IF;
  IF num_nulls(v_amount, v_unit, v_period) NOT IN (0, 3) THEN
    RAISE EXCEPTION 'a time investment is an amount, a unit and a period, never part of one';
  END IF;

  -- The gardener's own answer, written first so it lands with the garden or not at all.
  -- Left alone where the caller said nothing, so a guess never replaces an answer.
  IF v_time_budget IS NOT NULL THEN
    UPDATE profiles SET weekly_time_budget = v_time_budget WHERE id = v_caller;
  END IF;

  -- A band and no investment is a build that predates the three parts, so the
  -- band it sent is what it meant by them.
  IF v_amount IS NULL AND v_time_budget IS NOT NULL THEN
    SELECT t.amount, t.unit, t.period INTO v_amount, v_unit, v_period
    FROM time_investment_for_band(v_time_budget) AS t;
  END IF;

  IF v_amount IS NOT NULL THEN
    UPDATE profiles
    SET time_investment_amount = v_amount,
        time_investment_unit   = v_unit,
        time_investment_period = v_period
    WHERE id = v_caller;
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
    growing_season_days, soil_temp_10c_doy, warm_nights_doy, warm_soil_doy, warm_soil_never, source_note, computed_at
  )
  SELECT
    c.cell_key, c.latitude, c.longitude, c.hardiness_zone, c.zone_source,
    c.derived_hardiness_zone, c.mean_annual_extreme_min_c,
    c.last_frost_doy_p10, c.last_frost_doy_p50, c.last_frost_doy_p90,
    c.first_frost_doy_p10, c.first_frost_doy_p50, c.first_frost_doy_p90,
    c.growing_season_days, c.soil_temp_10c_doy, c.warm_nights_doy, c.warm_soil_doy, c.warm_soil_never, c.source_note,
    c.computed_at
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
    warm_nights_doy           smallint,
    warm_soil_doy             smallint,
    warm_soil_never           boolean,
    source_note               text,
    computed_at               timestamptz
  )
  ON CONFLICT (cell_key) DO UPDATE
    SET warm_nights_doy = COALESCE(climate_cells.warm_nights_doy, EXCLUDED.warm_nights_doy),
        warm_soil_doy   = CASE WHEN climate_cells.warm_soil_never IS NULL
                               THEN EXCLUDED.warm_soil_doy
                               ELSE climate_cells.warm_soil_doy END,
        warm_soil_never = COALESCE(climate_cells.warm_soil_never, EXCLUDED.warm_soil_never);

  -- The cell key comes from the cell just written, so a key carried twice cannot disagree.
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

  -- The first space, through the one function that writes a space. The document is
  -- assembled here, so a key `create_garden` takes cannot reach `add_space` by accident.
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

CREATE OR REPLACE FUNCTION set_space_place(p_space uuid, p_place jsonb, p_climate_cell jsonb) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller   uuid := current_profile_id();
  v_location uuid;
  v_cell     text := p_climate_cell ->> 'cell_key';
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_space_place needs a signed-in caller';
  END IF;
  IF p_place IS NULL OR coalesce(btrim(coalesce(v_cell, '')), '') = '' THEN
    RAISE EXCEPTION 'a place is named with its town and the climate cell it sits in';
  END IF;

  SELECT s.location_id INTO v_location
    FROM garden_spaces s
   WHERE s.id = p_space
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_location IS NULL THEN
    RAISE EXCEPTION 'this gardener has no garden space with that identifier';
  END IF;

  INSERT INTO climate_cells (
    cell_key, latitude, longitude, hardiness_zone, zone_source,
    derived_hardiness_zone, mean_annual_extreme_min_c,
    last_frost_doy_p10, last_frost_doy_p50, last_frost_doy_p90,
    first_frost_doy_p10, first_frost_doy_p50, first_frost_doy_p90,
    growing_season_days, soil_temp_10c_doy, warm_nights_doy, warm_soil_doy, warm_soil_never, source_note, computed_at
  )
  SELECT
    c.cell_key, c.latitude, c.longitude, c.hardiness_zone, c.zone_source,
    c.derived_hardiness_zone, c.mean_annual_extreme_min_c,
    c.last_frost_doy_p10, c.last_frost_doy_p50, c.last_frost_doy_p90,
    c.first_frost_doy_p10, c.first_frost_doy_p50, c.first_frost_doy_p90,
    c.growing_season_days, c.soil_temp_10c_doy, c.warm_nights_doy, c.warm_soil_doy, c.warm_soil_never, c.source_note,
    c.computed_at
  FROM jsonb_to_record(p_climate_cell) AS c(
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
    warm_nights_doy           smallint,
    warm_soil_doy             smallint,
    warm_soil_never           boolean,
    source_note               text,
    computed_at               timestamptz
  )
  ON CONFLICT (cell_key) DO UPDATE
    SET warm_nights_doy = COALESCE(climate_cells.warm_nights_doy, EXCLUDED.warm_nights_doy),
        warm_soil_doy   = CASE WHEN climate_cells.warm_soil_never IS NULL
                               THEN EXCLUDED.warm_soil_doy
                               ELSE climate_cells.warm_soil_doy END,
        warm_soil_never = COALESCE(climate_cells.warm_soil_never, EXCLUDED.warm_soil_never);

  UPDATE locations l
     SET label = p.label,
         latitude = p.latitude,
         longitude = p.longitude,
         timezone = p.timezone,
         country = p.country,
         admin1 = p.admin1,
         source = p.source,
         climate_cell_key = v_cell
    FROM jsonb_to_record(p_place) AS p(
      label     text,
      latitude  double precision,
      longitude double precision,
      timezone  text,
      country   char(2),
      admin1    text,
      source    location_source
    )
   WHERE l.id = v_location;
END;
$$;

REVOKE ALL ON FUNCTION set_space_place(uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_space_place(uuid, jsonb, jsonb) TO authenticated;
