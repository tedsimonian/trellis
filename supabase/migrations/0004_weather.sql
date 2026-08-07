-- Weather, cached per rounded coordinate rather than per user.
--
-- Distinct locations are the billing unit, not users, and users cluster in
-- cities. Rounding to two decimal places is about 1 km, which costs nothing
-- against a 9 to 11 km grid.

CREATE TABLE weather_snapshots (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  climate_cell_key  text NOT NULL REFERENCES climate_cells(cell_key),
  -- Which upstream model produced this row. Recorded because the multi-model
  -- frost proxy counts models below freezing and cannot do that if it cannot
  -- tell them apart.
  model             text NOT NULL,
  issued_at         timestamptz NOT NULL,
  valid_date        date NOT NULL,
  tmin_c            real,
  tmax_c            real,
  precip_mm         real,
  precip_probability real CHECK (precip_probability BETWEEN 0 AND 1),
  soil_temp_c       real,
  frost_probability real CHECK (frost_probability BETWEEN 0 AND 1),
  -- How the probability was computed. Four national models quantise it to
  -- 0, 25, 50, 75 and 100 percent; a 50-member ensemble resolves about 2
  -- percent. Comparing one against thresholds meant for the other is the
  -- mistake this column exists to make impossible.
  frost_resolution  frost_probability_resolution,
  member_count      smallint,
  fetched_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (climate_cell_key, model, issued_at, valid_date)
);

CREATE INDEX weather_snapshots_cell_date_idx
  ON weather_snapshots (climate_cell_key, valid_date);

CREATE TABLE weather_observations (
  id               bigserial PRIMARY KEY,
  climate_cell_key text NOT NULL REFERENCES climate_cells(cell_key),
  observed_date    date NOT NULL,
  tmin_c           real,
  precip_mm        real,
  -- A user answer overrides the grid for their own space. That is the
  -- micro-climate gap closed by turning the user into a sensor rather than into
  -- a data-entry clerk, and it is the direct precedent for the greenhouse
  -- thermometer reading.
  source           weather_observation_source NOT NULL,
  -- Null for a grid row, which is shared by every space in the cell. Set for a
  -- user-confirmed row, which is authoritative for that space alone.
  garden_space_id  uuid REFERENCES garden_spaces(id) ON DELETE CASCADE,
  -- NULLS NOT DISTINCT so a second grid row for the same cell and day collides
  -- rather than silently duplicating.
  UNIQUE NULLS NOT DISTINCT (climate_cell_key, observed_date, source, garden_space_id)
);
