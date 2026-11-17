-- Stamps the day a garden's place moved, so rain read before the move never plans the new place.
-- decisions/0122

ALTER TABLE locations ADD COLUMN moved_on date;

COMMENT ON COLUMN locations.moved_on IS
  'The local day this place last moved to new coordinates, or null where it never moved. Sensor days on or before it belong to the old place and are not read as rain here.';

CREATE FUNCTION locations_stamp_move() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (NEW.latitude, NEW.longitude) IS NOT DISTINCT FROM (OLD.latitude, OLD.longitude) THEN
    RETURN NEW;
  END IF;
  NEW.moved_on := (now() AT TIME ZONE NEW.timezone)::date;
  RETURN NEW;
END;
$$;

CREATE TRIGGER locations_stamp_move_trg
  BEFORE UPDATE OF latitude, longitude ON locations
  FOR EACH ROW EXECUTE FUNCTION locations_stamp_move();
