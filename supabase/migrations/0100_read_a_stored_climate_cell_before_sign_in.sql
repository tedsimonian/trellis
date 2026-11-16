-- One stored climate cell, read by its key, by a phone that has not signed in yet.
-- decisions/0113

CREATE FUNCTION read_climate_cell(p_cell_key text)
RETURNS SETOF climate_cells
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT * FROM climate_cells WHERE cell_key = p_cell_key;
$$;

REVOKE ALL ON FUNCTION read_climate_cell(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION read_climate_cell(text) TO anon, authenticated;
