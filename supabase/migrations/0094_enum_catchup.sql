-- Catches a database that applied 0001_enums.sql early up with the enum labels added since.
-- GENERATED FILE. DO NOT EDIT. Source of truth: data/enums/*.yaml, written once by pnpm generate.
-- What a catch-up is: tools/codegen/README.md

-- What a sensor measures. Each value names its unit, so a stored number never needs a second column
-- to say what it is: metric on disk, converted for the gardener's chosen unit system only when it
-- is shown.
DO $$
BEGIN
  IF to_regtype('sensor_quantity') IS NULL THEN
    CREATE TYPE sensor_quantity AS ENUM (
      'rain_mm',
      'air_temp_min_c',
      'air_temp_max_c',
      'soil_moisture_pct',
      'soil_temp_c',
      'relative_humidity'
    );
  END IF;
END
$$;

-- Which brand or route a sensor's numbers come from. It decides how the engine gets the readings:
-- Ecowitt and Ambient Weather are pulled with the gardener's own keys, and a web push is sent by
-- the gardener's own hub.
DO $$
BEGIN
  IF to_regtype('sensor_source') IS NULL THEN
    CREATE TYPE sensor_source AS ENUM (
      'ecowitt',
      'ambient_weather',
      'web_push'
    );
  END IF;
END
$$;
