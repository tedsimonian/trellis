-- How many days the hardening-off run in progress lasts, fixed when it starts.
-- decisions/0106

ALTER TABLE plantings
  ADD COLUMN hardening_run_days smallint
    CONSTRAINT hardening_run_days_is_positive CHECK (hardening_run_days > 0);

COMMENT ON COLUMN plantings.hardening_run_days IS
  'How many days the hardening-off run in progress lasts, or null where no length was recorded. Read by hardeningDaysOf in @trellis/task-engine; a null with days done reads as the crop record''s full run.';

DROP FUNCTION set_hardening_progress(uuid, smallint, date);

CREATE FUNCTION set_hardening_progress(
  p_planting uuid,
  p_days smallint,
  p_on date,
  p_run_days smallint DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
  v_owned  uuid;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'set_hardening_progress needs a signed-in caller';
  END IF;
  IF p_days IS NULL OR p_on IS NULL THEN
    RAISE EXCEPTION 'a day of the run was done on a day, and this names none';
  END IF;
  IF p_days < 1 THEN
    RAISE EXCEPTION 'a run that has not begun says nothing, and nothing un-begins one';
  END IF;
  IF p_on > (now() + interval '1 day')::date THEN
    RAISE EXCEPTION 'a day of the run cannot have been done after today';
  END IF;

  SELECT p.id INTO v_owned
    FROM plantings p
    JOIN garden_spaces s ON s.id = p.garden_space_id
   WHERE p.id = p_planting
     AND s.profile_id = v_caller
     AND s.archived_at IS NULL;
  IF v_owned IS NULL THEN
    RAISE EXCEPTION 'this gardener has no planting with that identifier';
  END IF;

  UPDATE plantings
     SET hardening_off_days_done = p_days,
         last_hardened_off_on    = p_on
   WHERE id = v_owned
     AND p_days > hardening_off_days_done;

  -- A run lengthens for a cold night and never shortens.
  UPDATE plantings
     SET hardening_run_days = greatest(hardening_run_days, p_run_days)
   WHERE id = v_owned
     AND p_run_days IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION set_hardening_progress(uuid, smallint, date, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_hardening_progress(uuid, smallint, date, smallint) TO authenticated;
