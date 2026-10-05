-- A plant keeps the night the frost ended it.
--
-- A tender plant now ends on the first frost night the stored weather shows,
-- not on the average first frost date: decision 0046. The phone records that
-- night on the planting, and, when the gardener was away and no forecast named
-- a frost, the last clear night before the absence. The away screen and the
-- diary read both. A phone restored from the account has no weather history to
-- work them out again, so the account keeps them.
--
-- Null on every row written before this existed, and on every ending the
-- autumn did not decide: nobody recorded a frost night for them.

ALTER TABLE plantings
  ADD COLUMN ended_on date,
  ADD COLUMN last_clear_night date;

COMMENT ON COLUMN plantings.ended_on IS
  'The night the autumn frost ended this planting, as the phone found it in the weather. Null where the autumn did not end it.';
COMMENT ON COLUMN plantings.last_clear_night IS
  'The last clear night before an absence the autumn ended this planting in. Null where a forecast named the frost night.';

-- ---------------------------------------------------------------------------
-- The one write, carrying the new columns.
-- ---------------------------------------------------------------------------
--
-- The body is reproduced from `0073_an_ending_the_gardener_said.sql` with
-- `p_ended_on` and `p_last_clear_night` added and written. A planting that
-- already ended keeps its status and ending, and only fills in a frost night it
-- does not hold yet: a garden first sent with the plant already over writes the
-- status through `add_space`, and this is the call that then brings the nights.
-- The defaults keep a caller that names four arguments working.

DROP FUNCTION end_planting(uuid, planting_status, timestamptz, boolean);

CREATE FUNCTION end_planting(
  p_planting         uuid,
  p_status           planting_status,
  p_on               timestamptz,
  p_said             boolean DEFAULT false,
  p_ended_on         date DEFAULT NULL,
  p_last_clear_night date DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_status planting_status;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'end_planting needs a signed-in caller';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('harvested', 'failed', 'removed') THEN
    RAISE EXCEPTION 'a planting ends harvested, failed or removed';
  END IF;
  IF p_on IS NULL THEN
    RAISE EXCEPTION 'a planting ended on a day, and this names none';
  END IF;
  IF p_on::date > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'nothing can have ended after today';
  END IF;

  SELECT p.status INTO v_status
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  IF v_status IN ('harvested', 'failed', 'removed') THEN
    UPDATE plantings
       SET ended_on         = coalesce(ended_on, p_ended_on),
           last_clear_night = coalesce(last_clear_night, p_last_clear_night)
     WHERE id = p_planting;
    RETURN;
  END IF;

  IF v_status <> 'active' THEN
    RAISE EXCEPTION 'a plant that is not in the ground has not ended';
  END IF;

  UPDATE plantings
     SET status           = p_status,
         ended_at         = p_on,
         ending_said      = coalesce(p_said, false),
         ended_on         = p_ended_on,
         last_clear_night = p_last_clear_night
   WHERE id = p_planting;
END;
$$;

REVOKE ALL ON FUNCTION end_planting(uuid, planting_status, timestamptz, boolean, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION end_planting(uuid, planting_status, timestamptz, boolean, date, date) TO authenticated;
