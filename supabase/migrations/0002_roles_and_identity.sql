-- Roles, the portability wrapper, and the tables a person owns.
--
-- Two roles exist and they are not interchangeable.
--
--   trellis_app   The engine's role. Holds SELECT and INSERT on tasks and a
--                 column-level UPDATE on exactly two columns. This is layer 1
--                 of the immutability design.
--   authenticated The signed-in mobile client, which Supabase creates. Holds
--                 SELECT under row level security and EXECUTE on one function,
--                 and no UPDATE privilege at all.
--
-- Neither role is ever the table owner, on any host. Supabase's `postgres` and
-- Neon's `neon_superuser` both carry privileges that would walk straight
-- through every layer below, so the application must never connect as the owner.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'trellis_app') THEN
    CREATE ROLE trellis_app NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END
$$;

-- The one Supabase-specific expression in the whole schema, wrapped so it
-- appears exactly once. Every policy and the status function call this instead.
-- On a non-Supabase Postgres the body becomes
--   SELECT nullif(current_setting('app.current_user_id', true), '')::uuid
-- and nothing else in the schema changes. This is not a plan to leave Supabase;
-- it is a one-function insurance policy that costs nothing today.
CREATE FUNCTION current_profile_id() RETURNS uuid
LANGUAGE sql STABLE
SET search_path = public, auth, pg_temp
AS $$ SELECT auth.uid(); $$;

CREATE TABLE profiles (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id         uuid UNIQUE NOT NULL,
  timezone             text NOT NULL,
  locale               text NOT NULL DEFAULT 'en-US',
  unit_system          unit_system NOT NULL DEFAULT 'metric',
  -- The first provider is sticky and the sign-in screen tells a returning user
  -- which one they used, because Apple private relay addresses make email
  -- linking unreliable and a wrong link is worse than a duplicate account.
  first_auth_provider  auth_provider NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now()
);

-- The precomputed climate reference. Zones and frost bands are a short
-- computation over a temperature series, so this is seeded rather than called.
CREATE TABLE climate_cells (
  cell_key                    text PRIMARY KEY,
  latitude                    double precision NOT NULL,
  longitude                   double precision NOT NULL,
  hardiness_zone              text NOT NULL,
  zone_source                 zone_source NOT NULL,
  derived_hardiness_zone      text,
  mean_annual_extreme_min_c   double precision NOT NULL,
  last_frost_doy_p10          smallint NOT NULL,
  last_frost_doy_p50          smallint NOT NULL,
  last_frost_doy_p90          smallint NOT NULL,
  first_frost_doy_p10         smallint NOT NULL,
  first_frost_doy_p50         smallint NOT NULL,
  first_frost_doy_p90         smallint NOT NULL,
  growing_season_days         smallint NOT NULL,
  soil_temp_10c_doy           smallint,
  source_note                 text NOT NULL,
  computed_at                 timestamptz NOT NULL,
  CONSTRAINT last_frost_band_ordered CHECK (
    last_frost_doy_p10 <= last_frost_doy_p50 AND last_frost_doy_p50 <= last_frost_doy_p90
  ),
  CONSTRAINT first_frost_band_ordered CHECK (
    first_frost_doy_p10 <= first_frost_doy_p50 AND first_frost_doy_p50 <= first_frost_doy_p90
  )
);

CREATE TABLE locations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id       uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label            text NOT NULL,
  latitude         double precision NOT NULL,
  longitude        double precision NOT NULL,
  timezone         text NOT NULL,
  country          char(2) NOT NULL,
  admin1           text,
  source           location_source NOT NULL,
  climate_cell_key text REFERENCES climate_cells(cell_key)
);

CREATE TABLE garden_spaces (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name               text NOT NULL,
  -- Decides which task families fire at all, so the three exposures share one
  -- pipeline rather than forking it.
  exposure           exposure NOT NULL,
  placement          space_placement NOT NULL,
  location_id        uuid NOT NULL REFERENCES locations(id),
  aspect_degrees     smallint CHECK (aspect_degrees BETWEEN 0 AND 360),
  sun_hours_estimate real NOT NULL CHECK (sun_hours_estimate BETWEEN 0 AND 24),
  shade_level        shade_level NOT NULL,
  grow_light         grow_light NOT NULL DEFAULT 'none',
  created_at         timestamptz NOT NULL DEFAULT now(),
  archived_at        timestamptz
);

CREATE TABLE greenhouse_profiles (
  garden_space_id    uuid PRIMARY KEY REFERENCES garden_spaces(id) ON DELETE CASCADE,
  structure          greenhouse_structure NOT NULL,
  heating            greenhouse_heating NOT NULL,
  -- Where an offset exists at all it is a set point the user gave, never a
  -- model of the structure. That is what keeps it inside the prime directive.
  heater_set_point_c real,
  ventilation        greenhouse_ventilation NOT NULL,
  shading            greenhouse_shading NOT NULL,
  thermometer        greenhouse_thermometer NOT NULL,
  glazing_layers     smallint,
  floor_area_m2      real,
  notes              text,
  CONSTRAINT set_point_iff_heated CHECK (
    (heating = 'none') = (heater_set_point_c IS NULL)
  )
);

CREATE TABLE greenhouse_readings (
  id                  bigserial PRIMARY KEY,
  garden_space_id     uuid NOT NULL REFERENCES garden_spaces(id) ON DELETE CASCADE,
  reading_kind        greenhouse_reading_kind NOT NULL,
  value               real NOT NULL,
  observed_at         timestamptz NOT NULL,
  source              greenhouse_reading_source NOT NULL,
  reported_via_task_id uuid
);

CREATE TABLE containers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garden_space_id uuid NOT NULL REFERENCES garden_spaces(id) ON DELETE CASCADE,
  kind            container_kind NOT NULL,
  label           text NOT NULL,
  -- Usable rooting depth. Checked against a crop's minimum as a hard gate, not
  -- as a warning: a radish in a seed tray does not grow a radish.
  depth_cm        real NOT NULL CHECK (depth_cm > 0),
  volume_l        real CHECK (volume_l > 0),
  quantity        smallint NOT NULL DEFAULT 1 CHECK (quantity > 0)
);
