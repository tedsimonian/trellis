-- Adds sensors, their readings and their measured days, and the three functions a gardener writes them through.

CREATE TABLE sensors (
  id            uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id    uuid          NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  client_key    text          NOT NULL CHECK (btrim(client_key) <> ''),
  label         text          NOT NULL CHECK (btrim(label) <> ''),
  source        sensor_source NOT NULL,
  vendor_ref    text          CHECK (vendor_ref IS NULL OR btrim(vendor_ref) <> ''),
  location_id   uuid          NOT NULL REFERENCES locations(id),
  container_id  uuid          REFERENCES containers(id) ON DELETE SET NULL,
  push_key_hash text          UNIQUE,
  last_heard_at timestamptz,
  created_at    timestamptz   NOT NULL DEFAULT now(),
  UNIQUE (profile_id, client_key)
);

CREATE INDEX sensors_location_idx ON sensors (location_id);

COMMENT ON TABLE sensors IS
  'A device that measures the garden. Written by the gardener only through add_sensor, rename_sensor and remove_sensor.';

COMMENT ON COLUMN sensors.client_key IS
  'The key the phone made for this sensor, so a retried add_sensor lands on the same row.';

COMMENT ON COLUMN sensors.label IS
  'The gardener''s own name for the sensor. It is shown in the Sensors list and never on a card.';

COMMENT ON COLUMN sensors.vendor_ref IS
  'The station id at the brand. Never a secret and never a coordinate.';

COMMENT ON COLUMN sensors.location_id IS
  'The gardener''s existing place. A sensor stores no coordinates of its own.';

COMMENT ON COLUMN sensors.container_id IS
  'The bed or planter a soil sensor sits in, or null. Nothing writes it yet.';

COMMENT ON COLUMN sensors.push_key_hash IS
  'The SHA-256 of the key a pushing sensor sends, or null where the engine pulls. The key itself is never stored.';

COMMENT ON COLUMN sensors.last_heard_at IS
  'When the engine last got a reading from this sensor. Written by the engine only.';

CREATE TABLE sensor_secrets (
  sensor_id   uuid     PRIMARY KEY REFERENCES sensors(id) ON DELETE CASCADE,
  ciphertext  bytea    NOT NULL,
  key_version smallint NOT NULL
);

COMMENT ON TABLE sensor_secrets IS
  'The gardener''s keys for a pulled brand, AES-256-GCM encrypted. The key that opens them lives in the engine environment and never in this database. No client role reads this table.';

CREATE TABLE sensor_readings (
  sensor_id   uuid               NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  quantity    sensor_quantity    NOT NULL,
  observed_at timestamptz        NOT NULL,
  value       real               NOT NULL,
  raw_value   real,
  PRIMARY KEY (sensor_id, quantity, observed_at)
);

COMMENT ON TABLE sensor_readings IS
  'Raw readings, kept briefly and folded into sensor_days. Written by the engine only. No client role reads this table.';

COMMENT ON COLUMN sensor_readings.value IS
  'The reading in the unit the quantity names.';

COMMENT ON COLUMN sensor_readings.raw_value IS
  'The sensor''s own number before any calibration, or null where it has none.';

CREATE TABLE sensor_days (
  sensor_id  uuid            NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  quantity   sensor_quantity NOT NULL,
  local_date date            NOT NULL,
  value      real            NOT NULL,
  coverage   real            NOT NULL CHECK (coverage BETWEEN 0 AND 1),
  PRIMARY KEY (sensor_id, quantity, local_date)
);

COMMENT ON TABLE sensor_days IS
  'One measured day per sensor and quantity. Both planners read it. Written by the engine only.';

COMMENT ON COLUMN sensor_days.local_date IS
  'The garden''s own calendar day, taken in the time zone of the sensor''s location.';

COMMENT ON COLUMN sensor_days.coverage IS
  'The share of the day the readings cover, from 0 to 1. A partial day does not replace the forecast.';

REVOKE ALL ON sensors, sensor_secrets, sensor_readings, sensor_days FROM anon, authenticated;

GRANT SELECT ON sensors, sensor_days TO authenticated;

GRANT SELECT ON sensors TO trellis_app;
GRANT UPDATE (last_heard_at) ON sensors TO trellis_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON sensor_secrets, sensor_readings, sensor_days TO trellis_app;

ALTER TABLE sensors ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE sensor_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY sensors_owner_read ON sensors FOR SELECT TO authenticated USING (
  profile_id = current_profile_id()
);

CREATE POLICY sensor_days_owner_read ON sensor_days FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM sensors
     WHERE sensors.id = sensor_days.sensor_id
       AND sensors.profile_id = current_profile_id()
  )
);

CREATE POLICY sensors_engine_read ON sensors FOR SELECT TO trellis_app USING (true);
CREATE POLICY sensors_engine_heard ON sensors FOR UPDATE TO trellis_app USING (true) WITH CHECK (true);
CREATE POLICY sensor_secrets_engine_all ON sensor_secrets TO trellis_app USING (true) WITH CHECK (true);
CREATE POLICY sensor_readings_engine_all ON sensor_readings TO trellis_app USING (true) WITH CHECK (true);
CREATE POLICY sensor_days_engine_all ON sensor_days TO trellis_app USING (true) WITH CHECK (true);

CREATE FUNCTION sensors_label_is_a_name() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF char_length(NEW.label) > trellis_name_ceiling() THEN
    RAISE EXCEPTION 'a sensor is called something, and this is longer than a name';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER sensors_label_is_a_name_trg
  BEFORE INSERT OR UPDATE OF label ON sensors
  FOR EACH ROW EXECUTE FUNCTION sensors_label_is_a_name();

CREATE FUNCTION add_sensor(
  p_client_key  text,
  p_label       text,
  p_source      sensor_source,
  p_vendor_ref  text,
  p_location_id uuid
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_label  text := btrim(coalesce(p_label, ''));
  v_id     uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'add_sensor needs a signed-in caller';
  END IF;
  IF coalesce(btrim(p_client_key), '') = '' THEN
    RAISE EXCEPTION 'a sensor is added with the key the phone made for it';
  END IF;
  IF v_label = '' THEN
    RAISE EXCEPTION 'a sensor needs a name';
  END IF;
  IF p_source IS NULL THEN
    RAISE EXCEPTION 'a sensor needs a source';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM locations WHERE id = p_location_id AND profile_id = v_caller
  ) THEN
    RAISE EXCEPTION 'this gardener has no place with that identifier';
  END IF;

  INSERT INTO sensors (profile_id, client_key, label, source, vendor_ref, location_id)
  VALUES (v_caller, btrim(p_client_key), v_label, p_source, nullif(btrim(coalesce(p_vendor_ref, '')), ''), p_location_id)
  ON CONFLICT (profile_id, client_key) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM sensors
     WHERE profile_id = v_caller AND client_key = btrim(p_client_key);
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION add_sensor(text, text, sensor_source, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION add_sensor(text, text, sensor_source, text, uuid) TO authenticated;

CREATE FUNCTION rename_sensor(p_sensor uuid, p_label text) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_label  text := btrim(coalesce(p_label, ''));
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'rename_sensor needs a signed-in caller';
  END IF;
  IF v_label = '' THEN
    RAISE EXCEPTION 'a sensor needs a name';
  END IF;

  UPDATE sensors SET label = v_label
   WHERE id = p_sensor AND profile_id = v_caller;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION rename_sensor(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION rename_sensor(uuid, text) TO authenticated;

CREATE FUNCTION remove_sensor(p_sensor uuid) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'remove_sensor needs a signed-in caller';
  END IF;

  DELETE FROM sensors WHERE id = p_sensor AND profile_id = v_caller;

  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION remove_sensor(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION remove_sensor(uuid) TO authenticated;
