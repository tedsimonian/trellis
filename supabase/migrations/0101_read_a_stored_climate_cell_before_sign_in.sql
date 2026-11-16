-- One stored climate cell, read by its key, by a phone that has not signed in yet.
-- decisions/0113

CREATE FUNCTION read_climate_cell(p_cell_key text)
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
    warm_nights_doy
  FROM climate_cells
  WHERE cell_key = p_cell_key;
$$;

REVOKE ALL ON FUNCTION read_climate_cell(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION read_climate_cell(text) TO anon, authenticated;
