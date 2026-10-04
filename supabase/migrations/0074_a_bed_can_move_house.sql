-- A bed's place, changed when its gardener moves house.
--
-- 0040 left where a bed is fixed for the life of the space: a bed somewhere else
-- was a new bed. That answer fits a gardener who adds a plot at a friend's house.
-- It does not fit one who moves, because every bed they own is then somewhere
-- else at once, and the only way to say so was to delete the lot and set up
-- again. Changing city on the You tab now asks whether the beds move too, and
-- re-plans them if the answer is yes.
--
-- ---------------------------------------------------------------------------
-- What this writes.
-- ---------------------------------------------------------------------------
--
-- The place the bed hangs off, and the climate cell that place sits in. A bed
-- has no place of its own: `garden_spaces.location_id` names a `locations` row,
-- and after 0021 several beds of one garden share one. Moving a bed therefore
-- rewrites that row in place, so a bed that shares it moves with it, which is
-- what a gardener who moved house wants. The caller says it once per bed and
-- every call states the same place, so a request that timed out and landed
-- anyway costs nothing and a second one costs nothing either.
--
-- The cell is written the way `create_garden` writes one, and for the same
-- reason: the first measurement of a cell stands, so a cell already held is left
-- alone. The caller sends the measured cell and never one that has been through
-- `guardFrostDates`, which runs on every read.
--
-- ---------------------------------------------------------------------------
-- What it deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It plans nothing. The phone rebuilds its own plan, and the engine reads the
-- new place the next time it runs. It touches no task, no plant and no
-- container, so a gardener's answers stay where they are.
--
-- Who may write it is settled the way every setter here settles it:
-- `SECURITY DEFINER`, a pinned `search_path`, granted to `authenticated` alone,
-- the space found by its identifier and the caller's profile in one predicate,
-- and a request naming somebody else's space refused in the words one naming
-- nothing gets.

CREATE FUNCTION set_space_place(p_space uuid, p_place jsonb, p_climate_cell jsonb) RETURNS void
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
    growing_season_days, soil_temp_10c_doy, source_note, computed_at
  )
  SELECT
    c.cell_key, c.latitude, c.longitude, c.hardiness_zone, c.zone_source,
    c.derived_hardiness_zone, c.mean_annual_extreme_min_c,
    c.last_frost_doy_p10, c.last_frost_doy_p50, c.last_frost_doy_p90,
    c.first_frost_doy_p10, c.first_frost_doy_p50, c.first_frost_doy_p90,
    c.growing_season_days, c.soil_temp_10c_doy, c.source_note, c.computed_at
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
    source_note               text,
    computed_at               timestamptz
  )
  ON CONFLICT (cell_key) DO NOTHING;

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
